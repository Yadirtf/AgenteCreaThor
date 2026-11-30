"""API REST: python -m crm."""

import uvicorn

from comun import logs
from crm.api import crear_app
from crm.config import Config
from crm.contenedor import construir_crm


def main() -> None:
    config = Config()
    logs.configurar("ms-crm", config.nivel_log)
    app = crear_app(construir_crm(config), config.token_interno)
    uvicorn.run(app, host="0.0.0.0", port=config.puerto, log_config=None)  # noqa: S104


if __name__ == "__main__":
    main()
