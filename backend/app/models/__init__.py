"""Export all SQLAlchemy models for Alembic discovery."""

from app.models.history import AnalysisHistory
from app.models.prompt import SavedPrompt

__all__ = ["AnalysisHistory", "SavedPrompt"]
