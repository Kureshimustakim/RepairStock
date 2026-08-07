"""Generate a local dev root CA (once) and a backend TLS leaf cert signed by
it (every run, covering whatever LAN IP this machine currently has).

The root CA only needs to be installed as a trusted certificate on a test
device ONCE. Re-running this script after switching networks regenerates
just the leaf cert for the new IP - already-trusted-root devices pick it up
automatically, no reinstall needed.

Usage: from backend/, with the venv active:
    python scripts/generate_dev_certs.py
"""
import ipaddress
import socket
from datetime import datetime, timedelta, timezone
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

CERTS_DIR = Path(__file__).resolve().parent.parent / "certs"
ROOT_KEY_PATH = CERTS_DIR / "dev-root-ca.key"
ROOT_CERT_PEM_PATH = CERTS_DIR / "dev-root-ca.pem"
ROOT_CERT_DER_PATH = CERTS_DIR / "dev-root-ca.crt"
SERVER_KEY_PATH = CERTS_DIR / "dev-server.key"
SERVER_CERT_PATH = CERTS_DIR / "dev-server.crt"


def get_lan_ip() -> str:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def generate_root_ca():
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "RepairStock Dev Root CA")])
    now = datetime.now(timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(days=1))
        .not_valid_after(now + timedelta(days=3650))
        .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
        .add_extension(
            x509.KeyUsage(
                digital_signature=False,
                content_commitment=False,
                key_encipherment=False,
                data_encipherment=False,
                key_agreement=False,
                key_cert_sign=True,
                crl_sign=True,
                encipher_only=False,
                decipher_only=False,
            ),
            critical=True,
        )
        .sign(key, hashes.SHA256())
    )
    ROOT_KEY_PATH.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )
    ROOT_CERT_PEM_PATH.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    ROOT_CERT_DER_PATH.write_bytes(cert.public_bytes(serialization.Encoding.DER))
    return key, cert


def load_root_ca():
    key = serialization.load_pem_private_key(ROOT_KEY_PATH.read_bytes(), password=None)
    cert = x509.load_pem_x509_certificate(ROOT_CERT_PEM_PATH.read_bytes())
    return key, cert


def generate_leaf_cert(root_key, root_cert, lan_ip: str):
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, lan_ip)])

    san_list = [x509.DNSName("localhost"), x509.IPAddress(ipaddress.ip_address("127.0.0.1"))]
    try:
        ip_obj = ipaddress.ip_address(lan_ip)
        if ip_obj not in (san.value for san in san_list if isinstance(san, x509.IPAddress)):
            san_list.append(x509.IPAddress(ip_obj))
    except ValueError:
        pass

    now = datetime.now(timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(root_cert.subject)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(days=1))
        .not_valid_after(now + timedelta(days=825))
        .add_extension(x509.SubjectAlternativeName(san_list), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
        .sign(root_key, hashes.SHA256())
    )
    SERVER_KEY_PATH.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )
    SERVER_CERT_PATH.write_bytes(cert.public_bytes(serialization.Encoding.PEM))


def main():
    CERTS_DIR.mkdir(exist_ok=True)
    lan_ip = get_lan_ip()

    is_new_root = not (ROOT_KEY_PATH.exists() and ROOT_CERT_PEM_PATH.exists())
    if is_new_root:
        root_key, root_cert = generate_root_ca()
    else:
        root_key, root_cert = load_root_ca()

    generate_leaf_cert(root_key, root_cert, lan_ip)

    print(f"Server cert generated for {lan_ip} -> {SERVER_CERT_PATH}")
    print()
    if is_new_root:
        print("New root CA generated. One-time step: install it as a trusted CA on your test device.")
    else:
        print(f"Reused existing root CA ({ROOT_CERT_PEM_PATH}) - no device reinstall needed.")
    print()
    print("Next steps:")
    print(f"  1. Copy {ROOT_CERT_DER_PATH} to your phone, open it, install as a CA certificate")
    print("     (Settings > Security > Encryption & credentials > Install a certificate > CA certificate)")
    print(f"  2. Start the backend with:")
    print(
        f"     uvicorn app.main:app --host 0.0.0.0 --port 8000 "
        f"--ssl-keyfile {SERVER_KEY_PATH} --ssl-certfile {SERVER_CERT_PATH}"
    )
    print(f"  3. Set REACT_APP_BACKEND_URL=https://{lan_ip}:8000 in frontend/.env.production.local")


if __name__ == "__main__":
    main()
