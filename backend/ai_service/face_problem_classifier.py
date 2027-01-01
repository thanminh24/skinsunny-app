from __future__ import annotations

from ai_service.model_loader import get_face_learner


def run_classification(image_path: str, model_path: str) -> dict[str, any]:
    learner, labels = get_face_learner(model_path)

    from fastai.vision.all import PILImage

    image = PILImage.create(image_path)
    _, _, probs = learner.predict(image)
    probs_list = [float(prob) for prob in probs]
    all_scores = {labels[i]: probs_list[i] for i in range(len(labels))}

    sorted_items = sorted(
        all_scores.items(), key=lambda item: item[1], reverse=True
    )
    top_problem, top_confidence = (
        sorted_items[0] if sorted_items else ('Unknown', 0.0)
    )

    return {
        'face_problems': all_scores,
        'top_problem': top_problem,
        'top_confidence': top_confidence,
    }
