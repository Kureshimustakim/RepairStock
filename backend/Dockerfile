FROM python:3.13-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Cloud Run sets $PORT at runtime (defaults to 8080) and requires the
# container to listen on it - shell form so $PORT actually expands.
CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080}
