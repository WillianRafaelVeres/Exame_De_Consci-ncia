"""Tempos litúrgicos do calendário de 1962 (Rubricae Generales de 1960, n. 71–76).

Implementação de referência do módulo TypeScript do app (src/breviario/liturgicalCalendar.ts).
As duas devem dar o mesmo resultado para todas as datas (conferido por check_calendar.py).

A Páscoa usa o algoritmo gregoriano anônimo (Meeus/Jones/Butcher), diferente da fórmula que o
motor do DO usa (Date::Easter), para que uma confira a outra.

Tempos (um por dia civil; as Primeiras Vésperas não mudam o tempo do dia):
  adventus          1º domingo do Advento até 24/12
  nativitatis       25/12 até 05/01
  epiphaniae        06/01 até 13/01
  post_epiphaniam   14/01 até o sábado antes da Septuagésima
  septuagesimae     Septuagésima até a terça antes das Cinzas
  quadragesimae     Quarta-feira de Cinzas até o sábado antes do 1º domingo da Paixão
  passionis         1º domingo da Paixão até o Sábado Santo
  paschale          Páscoa até o sábado depois de Pentecostes
  post_pentecosten  domingo da Santíssima Trindade até o sábado antes do Advento
"""
import datetime as dt

D = dt.timedelta


def easter(year):
    a = year % 19
    b, c = divmod(year, 100)
    d, e = divmod(b, 4)
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    month, day = divmod(h + l - 7 * m + 114, 31)
    return dt.date(year, month, day + 1)


def first_advent_sunday(year):
    christmas = dt.date(year, 12, 25)
    # domingo entre 27/11 e 03/12: o 4º domingo antes do Natal
    return christmas - D(days=(christmas.weekday() + 1) % 7 or 7) - D(weeks=3)


def season(date):
    y = date.year
    e = easter(y)
    adv = first_advent_sunday(y)
    if date >= adv:
        return 'adventus' if date < dt.date(y, 12, 25) else 'nativitatis'
    if date <= dt.date(y, 1, 5):
        return 'nativitatis'
    if date <= dt.date(y, 1, 13):
        return 'epiphaniae'
    if date < e - D(days=63):
        return 'post_epiphaniam'
    if date < e - D(days=46):
        return 'septuagesimae'
    if date < e - D(days=14):
        return 'quadragesimae'
    if date < e:
        return 'passionis'
    if date < e + D(days=56):
        return 'paschale'
    return 'post_pentecosten'
