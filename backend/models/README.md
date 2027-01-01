# AI Model Files

This directory is reserved for local AI model weights:

| File | Type | Purpose | Size |
|---|---|---|---|
| `acnes_model.pth` | PyTorch checkpoint | Face segmentation and acne heatmap overlay | ~94 MB |
| `face_problems_export.pkl` | FastAI Learner bundle | Skin condition classification | ~99 MB |

### Model Weight Setup

Due to file size limitations, large model weight binaries are excluded from version control. 

When running the application with AI analysis enabled:
1. Place `acnes_model.pth` and `face_problems_export.pkl` directly in this directory (`backend/models/`).
2. Alternatively, mount your model storage path via Docker volume in `docker-compose.yml`:
   ```yaml
   volumes:
     - ./backend/models:/app/models:ro
   ```

If model weights are not present, the `ai-service` will run and report that model files were not found while falling back safely.
