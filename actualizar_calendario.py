"""Compara o incorpora el calendario del Excel maestro sin tocar registros locales."""

from argparse import ArgumentParser
from datetime import date, datetime, timedelta
from pathlib import Path
from re import DOTALL, search
import json

from openpyxl import load_workbook


def dated_rows(workbook, sheet_name, date_column, required_columns):
    for row in workbook[sheet_name].iter_rows(min_row=5, values_only=True):
        if row and len(row) > date_column and isinstance(row[date_column], date):
            if len(row) < required_columns:
                raise ValueError(f"Fila incompleta en {sheet_name}: {row[date_column]}")
            yield row


def calendar_date(value):
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    raise ValueError(f"Fecha inválida: {value}")


def read_plan(excel):
    workbook = load_workbook(excel, read_only=True, data_only=True)
    try:
        days = {}
        for row in dated_rows(workbook, "Registro diario", 0, 4):
            day = calendar_date(row[0])
            if day in days:
                raise ValueError(f"Día duplicado: {day}")
            days[day] = {"am": row[2], "pm": row[3]}
        weeks = []
        for row in dated_rows(workbook, "Resumen semanal", 1, 5):
            weeks.append({"start": calendar_date(row[1]), "end": calendar_date(row[2]), "goal": row[3]})
        gym = {}
        for row in dated_rows(workbook, "Series gym", 0, 10):
            day, _, session, name, _, count, low, high, rir, rest = row[:10]
            if not isinstance(name, str) or not name.strip():
                raise ValueError(f"Ejercicio sin nombre: {day}")
            exercise = dict(session=session, name=name, sets=count, min=low, max=high, rir=rir, rest=rest,
                            basis="each" if "mancuerna" in name.lower() else "total")
            gym.setdefault(calendar_date(day), []).append(exercise)
    finally:
        workbook.close()
    validate_plan(days, weeks, gym)
    return dict(start=min(days), end=max(days), gymEnd=max(gym), days=days, weeks=weeks, gym=gym)


def validate_plan(days, weeks, gym):
    if not days or not weeks or not gym:
        raise ValueError("Calendario, metas o rutinas vacías")
    first = date.fromisoformat(min(days))
    if list(days) != [(first + timedelta(days=i)).isoformat() for i in range(len(days))]:
        raise ValueError("El calendario debe contener fechas consecutivas y ordenadas")
    expected = min(days)
    seen_mondays = set()
    for week in weeks:
        start = date.fromisoformat(week["start"])
        end = date.fromisoformat(week["end"])
        monday = start - timedelta(days=start.weekday())
        if week["start"] != expected or end < start or end > monday + timedelta(days=6) or monday in seen_mondays:
            raise ValueError(f"Semana inválida: {week}")
        if type(week["goal"]) not in (int, float) or week["goal"] < 0:
            raise ValueError(f"Meta inválida: {week}")
        seen_mondays.add(monday)
        expected = (end + timedelta(days=1)).isoformat()
    if weeks[-1]["end"] != max(days):
        raise ValueError("Las metas semanales deben cubrir el calendario")
    for day, exercises in gym.items():
        if day not in days:
            raise ValueError(f"Rutina fuera del calendario: {day}")
        names = set()
        for exercise in exercises:
            key = " ".join(exercise["name"].lower().split())
            bounds = (("sets", 1, 30), ("min", 1, 999), ("max", 1, 999), ("rir", 0, 99), ("rest", 0, 3600))
            if key in names or any(type(exercise[field]) is not int or not low <= exercise[field] <= high
                                   for field, low, high in bounds) or exercise["min"] > exercise["max"]:
                raise ValueError(f"Ejercicio inválido o duplicado el {day}: {exercise}")
            names.add(key)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--excel", type=Path, default=Path("PLAN_HYROX_MAESTRO.xlsx"))
    parser.add_argument("--html", type=Path, default=Path("hyrox-app/index.html"))
    parser.add_argument("--actualizar", action="store_true", help="Actualiza el HTML; sin esta opción solo compara")
    args = parser.parse_args()
    plan = read_plan(args.excel)
    source = args.html.read_text(encoding="utf-8")
    match = search(r'<script type="application/json" id="plan-data">(.*?)</script>', source, flags=DOTALL)
    if not match:
        raise SystemExit("No se encontró el bloque de datos integrado.")
    if json.loads(match.group(1)) != plan:
        if not args.actualizar:
            raise SystemExit("El Excel y el calendario incorporado tienen diferencias.")
        payload = json.dumps(plan, ensure_ascii=False, indent=2, allow_nan=False).replace("<", "\\u003c")
        updated = source[:match.start(1)] + payload + source[match.end(1):]
        args.html.write_text(updated, encoding="utf-8", newline="\n")
    print(f"Calendario verificado: {len(plan['days'])} días, {len(plan['weeks'])} metas, "
          f"{sum(map(len, plan['gym'].values()))} ejercicios.")


if __name__ == "__main__":
    main()
