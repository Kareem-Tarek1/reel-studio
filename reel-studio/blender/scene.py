# Starter: replace everything below the import. update(t, line, u) sets the whole picture for second t; line = 1, 2, 3..., u = seconds into that line.
from studio import *
st = Studio(sky="meadow_2"); lawn(clear=[])
you = Actor("people/you.blend", hair=dict(color="brown", top=.055), seed=1)
pal = Actor("people/pal.blend", hair=dict(color="black", top=.03, sides=.008, part=-.2), tone=(.70, .50, .40), stubble=.8, seed=2)

def update(t, line, u):
    odd = line % 2 == 0; talk = .5 + .5 * math.sin(t * 17)
    you.at(t, -.36, 0, facing=28, yaw=8); pal.at(t, .36, .05, facing=-28, yaw=-8)
    k = seg(u, .1, .5); pal.reach("R", (.12, -.34, 1.22), k, hand_dir=(-.6, -.7, .1), palm=(0, 0, 1))
    you.mood("laugh" if odd else "shock", .9, blink=you.blink(t)); pal.mood("happy" if odd else "smug", .9, talk=0 if odd else talk, blink=pal.blink(t))
    if odd: st.look((-.05, -1.75 + .05 * u, 1.58), (-.33, 0, 1.52), fov=27, focus=you.head(), fstop=2.8)
    else: st.look((0, -3.7 + .1 * u, 1.45), (0, 0, 1.12), fov=34, focus=you.head(), fstop=2.8)
st.run(update)
