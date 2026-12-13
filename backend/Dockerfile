FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY scripts/requirements-pelotas.txt /app/scripts/requirements-pelotas.txt
RUN pip install --no-cache-dir -r /app/scripts/requirements-pelotas.txt

COPY backend /app/backend
COPY prediction_engine /app/prediction_engine
COPY dashboard /app/dashboard
COPY data/processed /app/data/processed
COPY data/raw /app/data/raw

EXPOSE 8000

CMD ["uvicorn", "backend.api:app", "--host", "0.0.0.0", "--port", "8000"]
