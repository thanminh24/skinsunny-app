from __future__ import annotations

import logging
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / '.env'),
        env_file_encoding='utf-8',
        case_sensitive=False,
        extra='ignore',
    )

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls,
        init_settings,
        env_settings,
        dotenv_settings,
        file_secret_settings,
    ):
        # env vars win over .env file — lets Docker/CI/tests override without editing the file
        return (
            init_settings,
            env_settings,
            dotenv_settings,
            file_secret_settings,
        )

    app_name: str = 'SkinSunny Backend'
    app_env: str = 'development'
    debug: bool = True
    sql_echo: bool = False
    api_prefix: str = '/api/v1'
    secret_key: str = 'change-this-secret-in-production'
    algorithm: str = 'HS256'
    access_token_expire_minutes: int = 60 * 24 * 7
    database_url: str = Field(
        default='postgresql://skinsunny:skinsunny@localhost:5432/skinsunny',
        alias='DATABASE_URL',
    )
    frontend_url: str = 'http://localhost:3000'
    allow_origins: str = 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173'
    public_base_url: str = 'http://127.0.0.1:8000'
    upload_dir: str = str(BASE_DIR / 'var' / 'uploads')
    max_upload_mb: int = 128
    otp_expire_minutes: int = 10
    require_email_verification: bool = True
    expose_otp_preview: bool = False
    demo_accounts_enabled: bool = False
    demo_password: str | None = None
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str = 'no-reply@skinsunny.app'
    smtp_from_name: str = 'SkinSunny'
    smtp_use_tls: bool = True
    face_ai_enabled: bool = False
    face_ai_model_version: str = 'hybrid-face-analysis-v1'
    face_segmentation_model_path: str | None = None
    face_classifier_model_path: str | None = None
    acne_classifier_model_id: str = 'imfarzanansari/skintelligent-acne'
    face_ai_cache_dir: str = str(BASE_DIR / 'var' / 'model-cache')
    face_ai_mask_threshold: float = 0.2
    face_ai_mask_opacity: float = 0.85
    face_ai_min_component_area: int = 40
    vlm_ocr_provider: str = 'openrouter'
    vlm_ocr_model: str = 'google/gemini-2.5-flash'
    gemini_api_key: str | None = Field(default=None, alias='GEMINI_API_KEY')
    gemini_base_url: str | None = Field(
        default='https://generativelanguage.googleapis.com',
        alias='GEMINI_BASE_URL',
    )
    gemini_chat_model: str = Field(
        default='gemini-2.0-flash', alias='GEMINI_CHAT_MODEL'
    )

    # AI Inference Service
    ai_service_url: str = Field(
        default='http://localhost:8001', alias='AI_SERVICE_URL'
    )
    ai_service_enabled: bool = Field(default=False, alias='AI_SERVICE_ENABLED')
    ai_service_timeout: int = Field(default=90, alias='AI_SERVICE_TIMEOUT')

    # OpenRouter LLM
    openrouter_api_key: str | None = Field(
        default=None, alias='OPENROUTER_API_KEY'
    )
    openrouter_api_key_fallback: str | None = Field(
        default=None, alias='OPENROUTER_API_KEY_FALLBACK'
    )
    openrouter_base_url: str = Field(
        default='https://openrouter.ai/api/v1', alias='OPENROUTER_BASE_URL'
    )
    openrouter_chat_model: str = Field(
        default='google/gemma-4-26b-a4b-it:free', alias='OPENROUTER_CHAT_MODEL'
    )
    openrouter_enabled: bool = Field(default=False, alias='OPENROUTER_ENABLED')

    # PayOS
    payos_client_id: str | None = Field(default=None, alias='PAYOS_CLIENT_ID')
    payos_api_key: str | None = Field(default=None, alias='PAYOS_API_KEY')
    payos_checksum_key: str | None = Field(
        default=None, alias='PAYOS_CHECKSUM_KEY'
    )
    payos_return_url: str = Field(
        default='http://localhost:5173/subscription?status=success',
        alias='PAYOS_RETURN_URL',
    )
    payos_cancel_url: str = Field(
        default='http://localhost:5173/subscription?status=cancelled',
        alias='PAYOS_CANCEL_URL',
    )

    @field_validator(
        'debug',
        'sql_echo',
        'require_email_verification',
        'expose_otp_preview',
        'demo_accounts_enabled',
        'smtp_use_tls',
        mode='before',
    )
    @classmethod
    def parse_bool_flag(cls, value):
        if isinstance(value, bool):
            return value
        if isinstance(value, str):
            normalized = value.strip().lower()
            if normalized in {
                'true',
                '1',
                'yes',
                'y',
                'on',
                'debug',
                'development',
                'dev',
            }:
                return True
            if normalized in {
                'false',
                '0',
                'no',
                'n',
                'off',
                'release',
                'production',
                'prod',
                'staging',
            }:
                return False
        return value

    @field_validator('smtp_password', mode='before')
    @classmethod
    def normalize_smtp_password(cls, value):
        if isinstance(value, str):
            return ''.join(value.split())
        return value

    @property
    def origins_list(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.allow_origins.split(',')
            if origin.strip()
        ]

    def assert_production_secrets(self) -> None:
        """Raises RuntimeError at startup if production secrets are misconfigured."""
        if not self.require_email_verification:
            logging.getLogger(__name__).warning(
                'REQUIRE_EMAIL_VERIFICATION=false: registration email verification is temporarily bypassed'
            )
        if self.demo_accounts_enabled and not self.demo_password:
            raise RuntimeError(
                'DEMO_PASSWORD must be set when DEMO_ACCOUNTS_ENABLED is true'
            )
        if self.app_env == 'production':
            if self.secret_key == 'change-this-secret-in-production':
                raise RuntimeError(
                    'SECRET_KEY must be set to a secure random value in production'
                )
            if self.expose_otp_preview:
                raise RuntimeError(
                    'EXPOSE_OTP_PREVIEW must be false in production'
                )
            if self.debug:
                raise RuntimeError('DEBUG must be false in production')
            if self.demo_accounts_enabled:
                raise RuntimeError(
                    'DEMO_ACCOUNTS_ENABLED must be false in production'
                )


settings = Settings()
