from workshop import procedural, save
from outdoors import build_outdoors
from furniture import build_furniture
from apparel import clothing
from hall import build_hall

for name in ('Spiral', 'Screen', 'StacksA', 'StacksB'):
    procedural(name, "Library")
procedural("Canopy", "Courtyard")
build_furniture()
clothing()
build_hall()
build_outdoors()
save()
