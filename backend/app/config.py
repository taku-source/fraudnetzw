from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+psycopg2://fraudnet_user:fraudnet_pass@localhost:5432/fraudnetzw"
    SECRET_KEY: str = "change-this-to-a-long-random-string"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    ENVIRONMENT: str = "development"
    FRONTEND_URL: str | None = None

    # ML model settings
    ML_MODEL_PATH: str | None = None
    ML_MODEL_ENABLED: bool = False

    # Graph analysis
    GRAPH_ANALYSIS_ENABLED: bool = False
    # Scoring weights (sum not strictly enforced; normalized at runtime)
    WEIGHT_RULE: float = 0.5
    WEIGHT_ML: float = 0.3
    WEIGHT_GRAPH: float = 0.2
    WEIGHT_BEHAVIOUR: float = 0.0

    # Decision Engine thresholds based on the final weighted score
    FINAL_BLOCK_THRESHOLD: float = 80.0
    FINAL_REVIEW_THRESHOLD: float = 40.0

    class Config:
        env_file = ".env"


settings = Settings()
