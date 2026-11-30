# Imagen única para todos los servicios Python. Se construye con:
#   docker build -f docker/python.Dockerfile --build-arg SERVICIO=catalogo .
# Etapa 1: instala solo las dependencias del servicio elegido (uv.lock = versiones exactas).
FROM python:3.12-slim AS construccion
RUN pip install --no-cache-dir uv==0.11.32
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
ARG SERVICIO
COPY pyproject.toml uv.lock ./
COPY libs libs
COPY services services
RUN uv sync --frozen --no-dev --no-editable --package "${SERVICIO}"

# Etapa 2: imagen final sin uv ni código fuente suelto, con usuario sin privilegios.
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PATH=/app/.venv/bin:$PATH
RUN useradd --uid 10001 --no-create-home app
COPY --from=construccion /app/.venv /app/.venv
USER app
WORKDIR /app
