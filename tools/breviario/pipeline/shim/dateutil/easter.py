"""Substituto mínimo de dateutil.easter, só para rodar o calendário do Missalemeum (check_calendar.py).

Evita instalar pacotes: usa a mesma fórmula de seasons.easter (Meeus/Jones/Butcher).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from seasons import easter as _easter  # noqa: E402


def easter(year, method=3):
    return _easter(year)
