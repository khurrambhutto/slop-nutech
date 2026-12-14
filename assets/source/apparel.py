"""Draped outerwear in the standing figure's bind pose, in metres."""
from math import pi, cos, sin
from workshop import Part, xyz


def clothing():
    p=Part("Invigilator")
    indigo="1a304b"
    deep="16283f"
    teal="21436b"
    piping="d6b576"
    shade="173255"
    def surface(rows,fn,colors,n=48,reverse=False):
        verts = [xyz(fn(row, 2*pi*j/n)) for row in rows for j in range(n)]
        vs=[p.bm.verts.new(v) for v in verts]
        for row,color in enumerate(colors):
            slot=p.palette.setdefault(color,len(p.palette))
            for j in range(n):
                a=row*n+j
                b=row*n+(j+1)%n
                v=(vs[a],vs[b],vs[b+n],vs[a+n])
                face=p.bm.faces.new(v[::-1] if reverse else v)
                face.smooth=True
                face.material_index=slot

    # Flared navy gown with fine gold topstitching and a rippled hem.
    def gown(row,a):
        y,w,r,z=row
        pleat=(.003+.011*max(0,1-y))*(.6*cos(15*a+1.6*y)+sin(10*a-1.1*y))
        return (w+pleat)*sin(a),y+.011*cos(7*a)*max(0,.9-y),z+(r+pleat)*cos(a)
    skirt=[(.202,.277,.236,-.029),(.209,.276,.235,-.029),(.222,.275,.234,-.028),
           (.226,.275,.233,-.028),(.36,.259,.207,-.027),(.52,.238,.182,-.023),
           (.72,.219,.159,-.019),(.89,.202,.158,-.014),(.975,.191,.146,-.016),
           (1.074,.171,.137,-.013),(1.187,.168,.154,-.02),(1.284,.184,.135,-.026),
           (1.36,.212,.126,-.048),(1.416,.19,.107,-.052),(1.47,.085,.088,-.059)]
    surface(skirt,gown,[piping,deep,piping]+[indigo]*(len(skirt)-4),64)
    # Offset panel seam curves down the front.
    for i in range(len(skirt)-1):
        for a in (.12,.20):
            section=[]
            for row in skirt[i:i+2]:
                x,y,z=gown(row,a)
                section.append((x,y,z+.002))
            p.rod(*section,.0023,"45647a",6)

    # Rings run from the face opening to the nape. The opening follows the
    # cheeks and chin while the outer folds extend over the crown.
    hood=[
        (.061,1.579,.071,.035,.042),
        (.063,1.58,.076,.061,.045),
        (.067,1.58,.081,.067,.045),
        (.071,1.58,.088,.069,.045),
        (.085,1.583,.109,.064,.043),
        (.106,1.58,.153,.022,.034),
        (.119,1.579,.176,-.043,.016),
        (.122,1.575,.18,-.093,0),
        (.115,1.562,.17,-.136,-.004),
        (.096,1.547,.134,-.175,-.008),
        (.067,1.526,.09,-.193,-.009),
        (.005,1.515,.028,-.197,0)]
    def hood_ring(row,a):
        w,y,r,z,b=row
        fold=.0024*sin(9*a+19*z)
        # Open the upper arch to expose a high, rounded forehead.
        arch=min(1,max(0,(z+.039)/.096))*max(0,cos(a))**.72
        fold *= min(1, (w-.06)*34) if w>.06 else .5
        rise=.046*arch
        if w <= .063 and z>0:
            rise=.03*arch+.025*max(0,cos(a))*(sin(a)**2)
        if w==.067:
            rise=.045*arch
        # Keep the undercap behind the scarf as the head tilts down.
        tuck=.023*max(0.,-cos(a))**5
        return (w+fold)*sin(a)*(1+.11*arch),y+(r+fold)*cos(a)+rise,z-b*sin(a)**2-tuck
    surface(hood,hood_ring,["111723","121826","0e1420",shade,"2d5177",teal,teal,teal,teal,teal,teal],56)
    # Asymmetric scarf folds. A lower edge falls past the lapel on one side.
    wrap=[(1.526,.111,.119,-.059),(1.494,.124,.132,-.059),
          (1.462,.146,.157,-.059),(1.43,.181,.181,-.055),
          (1.418,.207,.188,-.053),(1.41,.222,.211,-.044),
          (1.405,.225,.219,-.038),(1.4,.232,.221,-.039),
          (1.397,.232,.221,-.04),(1.395,.231,.213,-.041)]
    def drape(row,a):
        y,w,r,z=row
        t=wrap.index(row)/(len(wrap)-1)
        drop=abs(cos(a))**1.45*(.21+.072*sin(2*a))
        offset=.009*sin(5*a+18*t)+.003*sin(13*a+t)
        return (w+offset)*sin(a),y-drop*t-.009*sin(4*a+7*t),z+(r+offset)*cos(a)
    surface(wrap,drape,[shade,teal,teal,shade,teal,teal,teal,"456384",teal],64,True)
    # Scarf pin, university card and clip.
    p.ball(.115,1.356,.121,.037,.037,.015,piping,n=16)
    p.box(-.088,1.195,.151,.064,.093,.006,"e7dfce",.004,ry=-.19)
    p.box(-.089,1.225,.155,.064,.023,.003,"275767",ry=-.19)
    p.box(-.091,1.198,.156,.026,.024,.003,teal,ry=-.19)
    for y in (1.165,1.175):
        p.box(-.09,y,.156,.043,.003,.003,"445864",ry=-.19)
    p.box(-.088,1.249,.15,.014,.027,.01,piping,.002)
    p.finish("Clothing")
