import subprocess
import os

os.chdir(r'c:\Users\yuvra\Downloads\viksitbharat')
result = subprocess.run(
    ['docker-compose', 'up', '-d', 'db', 'redis'],
    capture_output=True,
    text=True
)
print('STDOUT:', result.stdout)
print('STDERR:', result.stderr)
print('Return code:', result.returncode)