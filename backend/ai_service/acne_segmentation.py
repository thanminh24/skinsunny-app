from __future__ import annotations

import base64
from typing import Any

import cv2
import numpy as np
import torch

from ai_service.model_loader import get_segmentation_model


def run_segmentation(
    image_rgb: np.ndarray,
    model_path: str,
    mask_threshold: float = 0.2,
    mask_opacity: float = 0.85,
    min_component_area: int = 40,
) -> dict[str, Any]:
    model = get_segmentation_model(model_path)
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

    tensor = _preprocess(image_rgb)
    with torch.no_grad():
        output = model(tensor.to(device))
        if isinstance(output, (list, tuple)):
            output = output[0]
        probs = torch.sigmoid(output).squeeze().detach().cpu().numpy()
        if probs.ndim == 3:
            probs = probs[0]

    binary_mask = (probs > mask_threshold).astype(np.uint8)
    overlay, resized_mask = _overlay_mask(image_rgb, binary_mask, mask_opacity)
    regions = _extract_regions(resized_mask, min_component_area)
    acne_area_ratio = float(resized_mask.sum()) / float(resized_mask.size or 1)

    overlay_b64 = _image_to_b64(overlay)

    return {
        'acne_regions': regions,
        'acne_area_ratio': acne_area_ratio,
        'overlay_b64': overlay_b64,
    }


def _preprocess(image_rgb: np.ndarray, img_size: tuple[int, int] = (256, 256)):
    from albumentations import Compose, Normalize, Resize
    from albumentations.pytorch import ToTensorV2

    transform = Compose(
        [
            Resize(*img_size),
            Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            ToTensorV2(),
        ]
    )
    augmented = transform(image=image_rgb)
    return augmented['image'].unsqueeze(0)


def _overlay_mask(
    image_rgb: np.ndarray, mask_binary: np.ndarray, opacity: float
) -> tuple[np.ndarray, np.ndarray]:
    resized_mask = cv2.resize(
        mask_binary.astype(np.uint8),
        (image_rgb.shape[1], image_rgb.shape[0]),
        interpolation=cv2.INTER_NEAREST,
    )
    color_layer = np.zeros_like(image_rgb, dtype=np.uint8)
    color_layer[resized_mask == 1] = np.array([255, 0, 0], dtype=np.uint8)
    blended = cv2.addWeighted(image_rgb, 1.0, color_layer, opacity, 0.0)
    return blended, resized_mask


def _extract_regions(
    mask_binary: np.ndarray, min_area: int
) -> list[dict[str, Any]]:
    num_labels, _, stats, centroids = cv2.connectedComponentsWithStats(
        mask_binary, connectivity=8
    )
    regions: list[dict[str, Any]] = []
    for label_idx in range(1, num_labels):
        area = int(stats[label_idx, cv2.CC_STAT_AREA])
        if area < min_area:
            continue
        regions.append(
            {
                'x': int(stats[label_idx, cv2.CC_STAT_LEFT]),
                'y': int(stats[label_idx, cv2.CC_STAT_TOP]),
                'w': int(stats[label_idx, cv2.CC_STAT_WIDTH]),
                'h': int(stats[label_idx, cv2.CC_STAT_HEIGHT]),
                'centroid_x': float(centroids[label_idx][0]),
                'centroid_y': float(centroids[label_idx][1]),
                'area': float(area),
            }
        )
    regions.sort(key=lambda item: item['area'], reverse=True)
    return regions


def _image_to_b64(image_rgb: np.ndarray) -> str:
    _, buf = cv2.imencode('.png', cv2.cvtColor(image_rgb, cv2.COLOR_RGB2BGR))
    return base64.b64encode(buf.tobytes()).decode('utf-8')
