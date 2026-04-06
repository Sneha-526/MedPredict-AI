from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    SUPABASE_URL: str
    SUPABASE_ANON_KEY: str
    SUPABASE_SERVICE_ROLE_KEY: str
    SUPABASE_JWT_SECRET: str
    CORS_ORIGINS: str = "http://localhost:5173"
    MODEL_PATH: str = "app/ml/saved_models"

    model_config = {"env_file": ".env"}

    @property
    def cors_origins_list(self) -> List[str]:
        """Parse CORS_ORIGINS whether it's a single URL or comma-separated list."""
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
