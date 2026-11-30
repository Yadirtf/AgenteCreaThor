"""Consumidor de eventos del CRM (grupo-crm): python -m crm.consumidor."""

from comun import logs
from comun.eventos.consumidor import ConsumidorKafka
from crm.config import Config
from crm.contenedor import construir_crm


def main() -> None:
    config = Config()
    logs.configurar("ms-crm-consumidor", config.nivel_log)
    crm = construir_crm(config)
    ConsumidorKafka(config.kafka_bootstrap, config.kafka_grupo).ejecutar(crm.aplicar_evento)


if __name__ == "__main__":
    main()
