ARG MODEL_RUNTIME_IMAGE=locateanything:3b-c32291c-cuda13
FROM ${MODEL_RUNTIME_IMAGE}

ENV PYTHONUNBUFFERED=1 \
    HF_HUB_OFFLINE=1 \
    LOCATE_ANYTHING_MODEL_PATH=/models/locate-anything \
    ANNOTATED_OUTPUT_DIR=/var/lib/locate-anything/annotated

WORKDIR /app/locate-anything-service
COPY locate-anything-service/requirements-api.txt ./requirements-api.txt
RUN python -m pip install --no-cache-dir --target /opt/inspection-api -r requirements-api.txt
ENV PYTHONPATH=/opt/inspection-api:${PYTHONPATH}

COPY common/*.py /app/common/
COPY locate-anything-service/*.py ./

EXPOSE 9001
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s \
    CMD ["python", "-c", "import json, sys, urllib.request; response = urllib.request.urlopen('http://127.0.0.1:9001/ready', timeout=3); sys.exit(0 if json.load(response).get('ready') is True else 1)"]
ENTRYPOINT []
CMD ["python", "-m", "uvicorn", "app:app", "--host", "127.0.0.1", "--port", "9001", "--workers", "1"]
