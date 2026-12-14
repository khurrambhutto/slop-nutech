"""Nested profiles keep the seats inexpensive enough for a full hall."""
from math import pi,cos,sin,copysign
from workshop import Part,xyz
from furniture import sofa


def build_hall():
    sofa("FrontRow","d9c7ae","efdec4","5c4636","Auditorium")
    for name,cloth,red in [("TheatreRed","ba353d","e64d47"),("TheatreBlue","1c4889","2960ae")]:
        p=Part(name)
        b=p.box
        # Stretched superellipses for a rounded back and seat. The back is
        # raked, with a layered black acoustic shell and slim stitched trim.
        def cushion(rows,colors,n=12,seat=False):
            def soft(v):
                return copysign(abs(v)**.38,v)
            verts=[]
            for z,w,h,y in rows:
                for j in range(n):
                    x=w*soft(cos(2*pi*j/n))
                    yy=y+h*soft(sin(2*pi*j/n))
                    v=xyz((x,z,-yy)) if seat else xyz((x,yy,z-(yy-.5)*.13))
                    verts.append(p.bm.verts.new(v))
            for i,color in enumerate(colors):
                for j in range(n):
                    u=i*n+j
                    v=i*n+(j+1)%n
                    face=p.bm.faces.new((verts[u],verts[v],verts[v+n],verts[u+n]))
                    face.material_index=p.palette.setdefault(color,len(p.palette))
                    face.smooth=True
            for indices,color in [(reversed(range(n)),colors[0]),(range(len(verts)-n,len(verts)),colors[-1])]:
                face=p.bm.faces.new([verts[i] for i in indices])
                face.material_index=p.palette[color]
        cushion([(-.254,.211,.284,.73),(-.227,.26,.345,.729),(-.213,.269,.354,.73),
                 (-.148,.263,.347,.729),(-.105,.242,.306,.722)],
                ["272a30",cloth,red,cloth])
        cushion([(-.267,.19,.237,.726),(-.255,.218,.269,.725)],["343439"])
        cushion([(.315,.226,.182,-.056),(.392,.255,.211,-.059),(.451,.243,.204,-.058)],
                ["27272a",cloth],seat=True)
        for x in [-.289,.289]:
            b(x,.335,.01,.051,.535,.349,"27272c")
            b(x,.605,.003,.071,.048,.432,"363339")
            b(x,.634,.003,.069,.01,.426,"645147")
            b(x,.04,-.033,.064,.073,.392,"181c23")
        b(0,.109,-.157,.56,.041,.068,"242328")
        p.finish("Auditorium")
    p=Part("Lectern")
    b=p.box
    b(0,.056,0,.982,.112,.695,"482c26",.02)
    b(0,.619,0,.811,1.051,.469,"6b402a",.013)
    b(0,.673,.249,.719,.877,.048,"8d5130",.012)
    b(0,1.178,0,1.028,.126,.779,"694333",.02,rx=-.125)
    b(0,1.222,-.387,.962,.112,.036,"432d22",.006)
    for x in [-.31,.31]:
        p.rod((x,1.235,.196),(x,1.433,.196),.012,"2b2926",8)
        p.rod((x,1.433,.196),(x*.43,1.536,-.059),.011,"292a2a",8)
        p.rod((x*.43,1.536,-.059),(x*.35,1.549,-.123),.027,"22242b",12)
        for h in [.23,1.066]:
            b(0,h,.286,.638,.015,.018,"d7ab5f")
        b(x,.645,.286,.014,.846,.018,"d7ab5f")
    p.finish("Auditorium")
