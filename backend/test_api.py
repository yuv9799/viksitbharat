import urllib.request
import json

print("Testing GramSakhi AI API endpoints...")
print("=" * 50)

# Test root endpoint
try:
    with urllib.request.urlopen("http://localhost:8000/") as response:
        data = json.loads(response.read().decode())
        print("Root endpoint:", json.dumps(data, indent=2))
except Exception as e:
    print("Root endpoint failed:", str(e))

print("-" * 50)

# Test health endpoint
try:
    with urllib.request.urlopen("http://localhost:8000/health") as response:
        data = json.loads(response.read().decode())
        print("Health endpoint:", json.dumps(data, indent=2))
except Exception as e:
    print("Health endpoint failed:", str(e))

print("-" * 50)

# Test OpenAPI docs
try:
    with urllib.request.urlopen("http://localhost:8000/api/openapi.json") as response:
        spec = json.loads(response.read().decode())
        paths = list(spec.get("paths", {}).keys())
        print(f"OpenAPI spec: OK ({len(paths)} routes)")
        print("Routes:")
        for p in paths[:20]:
            print(f"  - {p}")
        if len(paths) > 20:
            print(f"  ... and {len(paths) - 20} more")
except Exception as e:
    print("OpenAPI spec failed:", str(e))