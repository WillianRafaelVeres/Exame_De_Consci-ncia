"""Confere os capítulos usados no acervo contra o EPUB fornecido pelo editor."""
import hashlib
import json
import re
import sys
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile


def parse_xml(archive, name):
    xml = archive.read(name)
    if b"<!ENTITY" in xml:
        raise ValueError(f"Entidade declarada em {name}")
    return ET.fromstring(xml)


def text_without_notes(element):
    parts = [element.text or ""]
    for child in element:
        tag = child.tag.rsplit("}", 1)[-1]
        classes = child.get("class", "").split()
        if not (tag in {"aside", "sup"} or "no" in classes or child.get("role") == "doc-noteref"):
            parts.append(text_without_notes(child))
        parts.append(child.tail or "")
    return "".join(parts)


def read_chapters(path, requests, allow_missing=False):
    chapters = {}
    with ZipFile(path) as epub:
        metadata = parse_xml(epub, "OEBPS/package.opf").find("{*}metadata")
        version = metadata.find("{*}meta[@property='schema:version']")
        if (version is None or version.text != "1.18"
                or "Figueiredo" not in metadata.findtext("{*}title", "")
                or "scriptura.fsspx.org" not in metadata.findtext("{*}publisher", "")):
            raise ValueError("O arquivo não se identifica como Figueiredo, Scriptura v1.18.")
        for key in sorted(set(requests)):
            if not re.fullmatch(r"[1-4]?[a-z]{2,6}\.[1-9][0-9]{0,2}", key):
                raise ValueError(f"Capítulo inválido: {key}")
            name = "OEBPS/xhtml/" + key.replace(".", "-") + ".xhtml"
            if allow_missing and name not in epub.NameToInfo:
                continue
            verses = {}
            root = parse_xml(epub, name)
            for paragraph in root.iter("{http://www.w3.org/1999/xhtml}p"):
                identifier = paragraph.get("id", "")
                if "verset" not in paragraph.get("class", "").split() or not re.fullmatch(r"v[1-9][0-9]*", identifier):
                    continue
                number = int(identifier[1:])
                if number in verses:
                    raise ValueError(f"Versículo repetido em {name}: {number}")
                verses[number] = " ".join(text_without_notes(paragraph).split())
            chapters[key] = verses
    with path.open("rb") as epub:
        digest = hashlib.file_digest(epub, "sha256").hexdigest()
    return {"sha256": digest, "chapters": chapters}


if __name__ == "__main__":
    print(json.dumps(read_chapters(Path(sys.argv[1]), json.load(sys.stdin), '--allow-missing' in sys.argv[2:]), ensure_ascii=True))
