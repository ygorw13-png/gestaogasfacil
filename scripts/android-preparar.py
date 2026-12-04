"""Ajusta o projeto Android gerado pelo Capacitor (permissões de localização e notificação)."""
import re, sys, pathlib

manifest = pathlib.Path("android/app/src/main/AndroidManifest.xml")
xml = manifest.read_text(encoding="utf-8")
permissoes = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.ACCESS_BACKGROUND_LOCATION",
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_LOCATION",
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.WAKE_LOCK",
]
faltam = [p for p in permissoes if p not in xml]
linhas = "".join(f'    <uses-permission android:name="{p}" />\n' for p in faltam)
xml = xml.replace("</manifest>", linhas + "</manifest>")
manifest.write_text(xml, encoding="utf-8")
print("permissões adicionadas:", faltam)
