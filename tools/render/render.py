"""Vyrenderuje podklady obrázků vozidel:  blender -b -P tools/render/render.py -- VÝSTUP [jméno,jméno…] [vzorky]
Z podkladů pak tools/render/pack.py složí learn/sprites.js."""
import importlib
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import stage  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
OUT = os.path.abspath(args[0])
WHAT = args[1].split(",") if len(args) > 1 and args[1] != "all" else None
SAMPLES = int(args[2]) if len(args) > 2 else 96


def light_top():
    """Pohled shora: měkké světlo souměrné podle podélné osy (obrázek se ve scéně otáčí)."""
    stage.world(0.72, 0.40, 0.08, spot=3.2)
    stage.area((0, 0.3, 7), (4.0, 7), 110, glossy=False)
    stage.area((0, 0, 14), (14, 14), 90, glossy=False)


def light_side():
    stage.world(0.95, 0.60, 0.16)
    stage.area((9, 1.5, 7), (8, 4), 620, (0, 0, 0.6))
    stage.area((3, 0, 9), (5, 9), 300, (0, 0, 0))


def light_front(sgn=1):
    stage.world(0.95, 0.58, 0.16)
    stage.area((-3.5, sgn * 9, 7), (7, 3.5), 800, (0, 0, 0.6))
    stage.area((0, sgn * 1.5, 9), (5, 5), 420, (0, 0, 0))


JOBS = {}


def job(fn):
    JOBS[fn.__name__] = fn
    return fn


@job
def car_top():
    import car
    stage.reset(SAMPLES)
    light_top()
    car.build(0.012)
    # jednotka grafiky = 10 cm; auto je ve scénách široké 20 jednotek, proto se obraz příčně lehce roztáhne (viz pack.py)
    stage.camera("top", (0, 0, 0), 2.40, 4.60, 90)
    stage.render(OUT + "/car_top")


@job
def car_side():
    import car
    stage.reset(SAMPLES)
    light_side()
    car.build(0.010)
    stage.camera("right", (0, 0, 0.78), 4.40, 1.60, 170)
    stage.render(OUT + "/car_side")


@job
def car_front():
    import car
    stage.reset(SAMPLES)
    light_front(1)
    car.build(0.009)
    stage.camera("front", (0, 0, 0.74), 2.40, 1.76, 320, dist=9, persp=True)
    stage.render(OUT + "/car_front")


@job
def car_rear():
    import car
    stage.reset(SAMPLES)
    light_front(-1)
    car.build(0.009)
    stage.camera("rear", (0, 0, 0.74), 2.40, 1.76, 320, dist=9, persp=True)
    stage.render(OUT + "/car_rear")


for modname in ("vehicles", "people", "bikes", "nature", "extras", "firstaid"):
    try:
        mod = importlib.import_module(modname)
    except ModuleNotFoundError as e:
        if e.name != modname:
            raise
        continue
    mod.register(JOBS, OUT, SAMPLES, light_top, light_side)

for name in (WHAT or list(JOBS)):
    print("==", name, flush=True)
    JOBS[name]()
