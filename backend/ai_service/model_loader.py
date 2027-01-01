from __future__ import annotations

import os
import platform
from pathlib import Path
from typing import Any

import torch

# Monkey-patch fastcore.utils.asdict for compatibility with older pickled models
# The model was saved with fastai that expected asdict in fastcore.utils
try:
    from fastcore.utils import asdict
except ImportError:
    from dataclasses import asdict

    import fastcore.utils

    fastcore.utils.asdict = asdict

# Global singletons — loaded once at startup, reused per request
_SEGMENTATION_MODEL: Any | None = None
_FACE_LEARNER: Any | None = None
_FACE_LABELS: list[str] = []
_ACNE_SEVERITY_PIPELINE: Any | None = None


def get_segmentation_model(model_path: str):
    global _SEGMENTATION_MODEL
    if _SEGMENTATION_MODEL is not None:
        return _SEGMENTATION_MODEL
    _SEGMENTATION_MODEL = _load_seg_model(model_path)
    return _SEGMENTATION_MODEL


def get_face_learner(model_path: str):
    global _FACE_LEARNER, _FACE_LABELS
    if _FACE_LEARNER is not None:
        return _FACE_LEARNER, _FACE_LABELS
    _FACE_LEARNER, _FACE_LABELS = _load_learner(model_path)
    return _FACE_LEARNER, _FACE_LABELS


def get_acne_severity_pipeline(model_id: str, cache_dir: str):
    global _ACNE_SEVERITY_PIPELINE
    if _ACNE_SEVERITY_PIPELINE is not None:
        return _ACNE_SEVERITY_PIPELINE
    _ACNE_SEVERITY_PIPELINE = _load_hf_pipeline(model_id, cache_dir)
    return _ACNE_SEVERITY_PIPELINE


def _load_seg_model(model_path: str):
    import segmentation_models_pytorch as smp

    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    model_path_obj = Path(model_path)
    if not model_path_obj.exists():
        raise FileNotFoundError(f'Segmentation model not found: {model_path}')

    # Fix for SMP decoder block naming differences across versions
    decoder_mod = smp.decoders.unet.decoder
    if not hasattr(decoder_mod, 'DecoderBlock') and hasattr(
        decoder_mod, 'UnetDecoderBlock'
    ):
        decoder_mod.DecoderBlock = decoder_mod.UnetDecoderBlock
    if not hasattr(decoder_mod, 'CenterBlock') and hasattr(
        decoder_mod, 'UnetCenterBlock'
    ):
        decoder_mod.CenterBlock = decoder_mod.UnetCenterBlock

    loaded_obj = torch.load(
        str(model_path_obj), map_location=device, weights_only=False
    )

    if hasattr(loaded_obj, 'eval') and hasattr(loaded_obj, 'to'):
        loaded_obj.to(device)
        loaded_obj.eval()
        _patch_decoder_blocks(loaded_obj)
        return loaded_obj

    model = smp.Unet(
        encoder_name='resnet34', encoder_weights=None, in_channels=3, classes=1
    )
    if isinstance(loaded_obj, dict):
        state_dict = (
            loaded_obj.get('state_dict')
            if isinstance(loaded_obj.get('state_dict'), dict)
            else loaded_obj
        )
    elif hasattr(loaded_obj, 'state_dict'):
        state_dict = loaded_obj.state_dict()
    else:
        raise RuntimeError('Unsupported segmentation checkpoint format')

    model.load_state_dict(state_dict, strict=False)
    model.to(device)
    model.eval()
    _patch_decoder_blocks(model)
    return model


def _patch_decoder_blocks(model: Any) -> None:
    for module in model.modules():
        if module.__class__.__name__.endswith('DecoderBlock') and not hasattr(
            module, 'interpolation_mode'
        ):
            module.interpolation_mode = 'nearest'


def _load_learner(model_path: str):
    if platform.system() == 'Linux':
        import pathlib

        pathlib.WindowsPath = pathlib.PosixPath

    from fastai.vision.all import load_learner

    learner_path = Path(model_path)
    if not learner_path.exists():
        raise FileNotFoundError(f'Face learner model not found: {model_path}')

    learner = load_learner(str(learner_path))
    labels = [str(label) for label in learner.dls.vocab]
    return learner, labels


def _load_hf_pipeline(model_id: str, cache_dir: str):
    from huggingface_hub import snapshot_download
    from transformers import pipeline

    cache_path = Path(cache_dir)
    cache_path.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault('HF_HOME', str(cache_path))
    os.environ.setdefault('HF_HUB_CACHE', str(cache_path / 'hub'))

    local_model_dir = snapshot_download(
        repo_id=model_id, cache_dir=str(cache_path)
    )
    device = 0 if torch.cuda.is_available() else -1
    return pipeline(
        task='image-classification', model=local_model_dir, device=device
    )
