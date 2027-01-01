from __future__ import annotations

import cv2
import numpy as np


def solid(h: int = 480, w: int = 640, val: int = 128) -> np.ndarray:
    return np.full((h, w, 3), val, dtype=np.uint8)


def gradient(h: int = 480, w: int = 640) -> np.ndarray:
    x = np.linspace(0, 255, w, dtype=np.uint8)
    return np.tile(x, (h, 1))[:, :, np.newaxis].repeat(3, axis=2)


def checkerboard(h: int = 480, w: int = 640, sq: int = 8) -> np.ndarray:
    grid = (np.indices((h, w)).sum(axis=0) // sq) % 2
    return (grid[:, :, np.newaxis] * 200).astype(np.uint8).repeat(3, axis=2)


def random_noise(h: int = 480, w: int = 640) -> np.ndarray:
    return np.random.default_rng(42).integers(
        70, 190, (h, w, 3), dtype=np.uint8
    )


def landscape_pattern(h: int = 480, w: int = 640) -> np.ndarray:
    y, x = np.indices((h, w))
    sky = 145 + 35 * np.sin(x / 38)
    terrain = 105 + 45 * np.sin((x + y) / 28)
    horizon = y > (h // 2 + 35 * np.sin(x / 55))
    img = np.where(horizon[:, :, None], terrain[:, :, None], sky[:, :, None])
    return np.clip(img, 0, 255).astype(np.uint8).repeat(3, axis=2)


def radial_gradient(h: int = 480, w: int = 640) -> np.ndarray:
    cy, cx = h // 2, w // 2
    y, x = np.ogrid[:h, :w]
    dist = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)
    norm = (255 * (1 - dist / dist.max())).astype(np.uint8)
    return norm[:, :, np.newaxis].repeat(3, axis=2)


def skin_oval(h: int = 480, w: int = 640) -> np.ndarray:
    img = solid(h, w, 115)
    cv2.ellipse(
        img,
        (w // 2, h // 2),
        (w // 4, int(h * 0.38)),
        0,
        0,
        360,
        (100, 150, 200),
        -1,
    )
    return img


def cartoon_eyes(h: int = 480, w: int = 640) -> np.ndarray:
    img = skin_oval(h, w)
    cv2.circle(img, (w // 2 - 65, h // 2 - 45), 22, (250, 250, 250), -1)
    cv2.circle(img, (w // 2 + 65, h // 2 - 45), 22, (250, 250, 250), -1)
    cv2.circle(img, (w // 2 - 65, h // 2 - 45), 8, (20, 20, 20), -1)
    cv2.circle(img, (w // 2 + 65, h // 2 - 45), 8, (20, 20, 20), -1)
    return img


def animal_proxy(h: int = 480, w: int = 640) -> np.ndarray:
    img = solid(h, w, 130)
    fur = np.random.default_rng(7).integers(
        80, 150, (220, 260, 3), dtype=np.uint8
    )
    img[130:350, 190:450] = fur
    cv2.ellipse(img, (w // 2, h // 2), (120, 100), 0, 0, 360, (95, 120, 145), 4)
    return img


BENCHMARK_IMAGES = {
    'solid_gray': solid,
    'gradient': gradient,
    'checkerboard': checkerboard,
    'noise': random_noise,
    'landscape': landscape_pattern,
    'radial_oval': radial_gradient,
    'skin_oval': skin_oval,
    'cartoon_eyes': cartoon_eyes,
    'animal_proxy': animal_proxy,
}
