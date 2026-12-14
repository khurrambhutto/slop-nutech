"""Original campus furniture. Prototypes face +Z and rest at y=0."""
from math import cos, sin, pi
from random import Random
from workshop import Part, xyz

steel,bright,iron = "9ca7af","e5e7e6","2b353c"
walnut,oak,beech = "714832","af7248","d49f63"
white,ivory = "faf9ef","eee7d8"


def sofa(name, leather, seam, trim, category):
    p=Part(name)
    b=p.box
    # Stainless rails, turned feet, stitched armrests and loose cushions.
    for x in (-.912,.912):
        b(x,.153,0,.047,.047,.806,bright,.007)
        for z in (-.34,.34):
            p.rod((x,.01,z),(x,.219,z),.028,steel)
            b(x,.019,z,.078,.026,.078,iron,.006)
    b(0,.251,0,2.112,.207,.833,trim,.043)
    b(0,.173,.403,2.092,.025,.026,bright,.007)
    b(0,.578,-.348,2.096,.714,.164,leather,.062,rx=-.10)
    for s in (-1,1):
        b(s*.962,.475,.009,.196,.454,.849,leather,.065)
        b(s*.963,.524,.433,.159,.011,.007,seam)
        for y in (.28,.36):
            b(s*1.052,y,0,.018,.019,.75,seam)
    for j in range(3):
        x=.576*(j-1)
        b(x,.416,.062,.574,.157,.723,leather,.072)
        b(x,.432,.422,.5,.008,.007,seam)
        b(x,.711,-.205,.579,.541,.196,leather,.077,rx=-.177)
        b(x,.714,-.104,.495,.009,.009,seam)
        for u in (-.104,.104):
            p.ball(x+u,.711,-.104,.025,.025,.016,trim,n=6)
    p.finish(category)


def chai(p,x,y,z,color):
    p.lathe(x,y,z,[(.076,0),(.093,.01),(.095,.016),(.074,.018)],ivory)
    p.lathe(x,y,z,[(.03,.018),(.037,.022),(.053,.099),(.054,.108),(.049,.109),(.047,.101)],color)
    p.lathe(x,y,z,[(.048,.097),(.048,.102)],"a55b2d")
    for i in range(6):
        def handle(j):
            a=j*pi/6
            return x+.046+.041*sin(a),y+.067+.029*cos(a),z
        p.rod(handle(i),handle(i+1),.006,color,6)
    p.rod((x-.044,y+.024,z+.066),(x+.118,y+.019,z+.069),.005,bright,5)
    p.ball(x-.043,y+.024,z+.066,.036,.008,.019,steel,n=6)


def book(p,x,y,z,w,depth,cover,angle=0):
    for dy in (.003,.043):
        p.box(x,y+dy,z,w,.006,depth,cover,ry=angle)
    p.box(x,y+.022,z,w-.018,.037,depth-.018,ivory,ry=angle)
    p.box(x-w*.48*cos(angle),y+.022,z+w*.48*sin(angle),.012,.038,depth,cover,ry=angle)
    p.box(x,y+.047,z,w*.62,.002,.027,"d6bf7c",ry=angle)


def low_table(cafe):
    p=Part("TeaTable" if cafe else "BookTable")
    b=p.box
    for s in (-1,1):
        x=s*.639
        for z in (-.269,.269):
            b(x,.203,z,.039,.407,.039,steel,.005)
        b(x,.027,0,.039,.038,.571,bright,.006)
        b(0,.113,s*.264,1.293,.032,.031,iron)
    b(0,.155,0,1.31,.049,.562,walnut,.014)
    b(0,.414,0,1.483,.077,.686,oak if cafe else walnut,.017)
    b(0,.457,0,1.468,.011,.677,"ecdfce" if cafe else oak,.004)
    if cafe:
        chai(p,-.36,.465,.065,white)
        chai(p,.384,.465,-.08,ivory)
        p.lathe(-.01,.464,-.04,[(.108,0),(.161,.013),(.16,.022),(.115,.016)],white)
        for i in range(3):
            a=i*2*pi/3
            p.lathe(.06*sin(a),.48,-.04+.06*cos(a),[(.065,0),(.051,.024),(.012,.097)],"c47c2f",3,ry=a)
    else:
        for i,c in enumerate(("1a4258","c4973f","8c4334")):
            book(p,-.28,.464+i*.047,.015,.245,.322,c,i*.15)
        chai(p,.431,.464,-.087,"3e664d")
    p.finish("Café" if cafe else "Library")


def serving_island():
    p=Part("Servery")
    b=p.box
    rng=Random(17)
    b(0,.113,0,3.39,.222,.796,iron,.036)
    b(0,.55,0,3.59,.866,.973,steel,.044)
    b(0,.55,.488,3.53,.583,.028,"b7c0bf",.009)
    for x in (-1.67,-.557,.557,1.67):
        b(x,.551,.508,.015,.585,.019,bright)
    for y in (.167,.248,.83,.925):
        b(0,y,.495,3.561,.033,.045,bright,.008)
    b(0,.986,0,3.613,.066,1.019,bright,.016)
    for x in (-1.703,0,1.703):
        p.rod((x,1.01,.413),(x,1.405,.296),.022,bright)
        p.rod((x,1.405,.296),(x,1.59,.071),.022,bright)
        p.rod((x,1.59,.071),(x,1.59,-.421),.022,bright)
    for y,z in ((1.03,.405),(1.41,.296),(1.594,.073),(1.594,-.42)):
        p.rod((-1.71,y,z),(1.71,y,z),.018,steel)
    b(0,1.603,-.167,3.43,.029,.512,"dae8e8",.011)
    b(0,1.576,-.158,3.233,.027,.035,"ffedc4",.008)
    # Recessed bain-marie pans, rounded lids, serving spoons and separate dishes.
    for i in range(6):
        x=-1.39+.556*i
        b(x,1.019,-.061,.514,.049,.599,iron,.017)
        b(x,1.053,-.061,.504,.047,.577,bright,.021)
        b(x,1.078,-.061,.452,.014,.519,"586469",.005)
        if i in (0,3):
            b(x,1.106,-.062,.484,.062,.568,"cdd4d5",.027)
            b(x,1.165,-.061,.163,.031,.038,iron,.009)
            for s in (-1,1): b(x+s*.061,1.145,-.061,.019,.052,.03,steel)
        else:
            tones=[("e7a452","bf6c38"),("78933f","568341"),("cb682d","9e3820"),
                   ("a36b28","c48738"),("edd493","ebae4c"),("ab4922","88341f")][i]
            b(x,1.093,-.061,.437,.022,.513,tones[1],.009)
            for j in range(17):
                dx=rng.uniform(-.165,.165)
                dz=rng.uniform(-.26,.14)
                p.lathe(x+dx,1.10,dz,[(.045,0),(.035,rng.random()*.053+.009)],rng.choice(tones),5)
            p.rod((x+.046,1.118,-.17),(x+.163,1.295,-.427),.011,bright)
        b(x,1.091,.365,.216,.116,.02,iron,.005,rx=-.28)
        b(x,1.092,.378,.191,.097,.012,ivory,rx=-.28)
        for y in (1.083,1.113):
            b(x,y,.388-(y-1.09)*.28,.098 if y<1.1 else .147,.011,.002,iron,rx=-.28)
    p.finish("Café")


def coffee():
    p=Part("CoffeeMachine")
    b=p.box
    b(0,.038,0,.878,.075,.606,iron,.024)
    b(0,.279,-.133,.84,.472,.265,"263636",.037)
    b(0,.419,.046,.864,.228,.497,"414847",.031)
    b(0,.414,.297,.82,.153,.02,steel,.007)
    for x in (-.259,.259):
        p.lathe(x,.415,.327,[(.056,-.024),(.053,.013),(.046,.016)],iron,16,rx=pi/2)
        p.lathe(x,.415,.348,[(.045,-.006),(.045,.002)],white,16,rx=pi/2)
        b(x,.423,.352,.004,.045,.002,iron,rz=.42)
        p.rod((x,.272,.157),(x,.31,.157),.069,bright,12)
        p.rod((x,.276,.157),(x-.092,.263,.355),.018,iron,8)
        chai(p,x,.079,.154,white)
    for i in range(5):
        b(i*.046-.092,.41,.322,.028,.033,.021,"90edb8" if i==4 else iron,.008)
    for k in range(9):
        x=(k%5-2)*.135
        p.lathe(x,.536+(k//5)*.089,.096,[(.056,0),(.056,.01),(.038,.089)],white,12)
    p.finish("Café")


def study_table():
    p=Part("StudyTable")
    b=p.box
    p.lathe(0,0,0,[(.402,0),(.402,.034),(.309,.058),(.071,.122),
                   (.067,.68),(.24,.708),(.24,.73)],steel,24)
    p.lathe(0,.723,0,[(.81,0),(.834,.008),(.834,.059),(.823,.067)],ivory,40)
    # Slim notebook computer, bezel, screen reflection, keyboard and touchpad.
    b(0,.803,-.166,.398,.021,.278,steel,.007)
    b(0,.932,-.303,.4,.248,.017,iron,.008,rx=-.193)
    b(0,.938,-.292,.378,.212,.007,"305669",rx=-.193)
    for j in range(5):
        b(-.051,.98-j*.016,-.291+j*.0031,.18-(j%3)*.021,.006,.003,"acd4cf",rx=-.193)
        for k in range(13):
            b(.026*(k-6),.816,-.262+j*.023,.023,.004,.019,iron)
    b(0,.815,-.091,.16,.002,.073,"929d9f",.0008)
    book(p,.401,.792,.119,.249,.325,"234663",.28)
    book(p,.421,.839,.108,.218,.303,"b65d34",.07)
    # Open textbook with centre binding and printed columns.
    for s in (-1,1):
        b(-.317+s*.116,.821,.32,.231,.051,.31,white,.005,rz=s*.093)
        for j in range(10):
            b(-.317+s*.116,.848,.22+.019*j,.167-.02*(j%4),.002,.004,"756b60",rz=s*.093)
    for j in (-1,0,1):
        p.rod((.16+j*.015,.799,.383),(.159+j*.015,.799,.578),.006,("253337","983530","aa7423")[j])
    p.finish("Library")


def chair():
    p=Part("StudyChair")
    b=p.box
    for s in (-1,1):
        x=.257*s
        p.rod((x,.029,-.222),(x,.029,.223),.016,steel)
        p.rod((x,.029,.223),(x,.434,.212),.017,bright)
        p.rod((x,.434,.212),(x,.434,-.228),.016,steel)
        p.rod((x,.434,-.228),(x,.872,-.325),.019,bright)
        for z in (-.18,.19):
            b(x,.013,z,.053,.02,.053,iron,.008)
        b(x,.541,-.018,.039,.184,.386,"34456c",.018)
    p.rod((-.262,.029,-.222),(.262,.029,-.222),.016,steel)
    b(0,.461,.007,.504,.081,.493,"273b61",.037)
    b(0,.739,-.253,.521,.406,.085,"304873",.039,rx=-.195)
    b(0,.807,-.218,.444,.009,.012,"4c6587",.004)
    p.finish("Library")


def plant():
    p=Part("Areca")
    rng=Random(348)
    p.lathe(0,0,0,[(.183,.01),(.207,.023),(.271,.455),(.272,.494),(.238,.494),(.23,.467)],ivory,24)
    p.lathe(0,0,0,[(.231,.457),(.231,.469)],"43352b",20)
    for i in range(24):
        a=i*2.399963
        s,c=sin(a),cos(a)
        h=1.22-i*.026+rng.uniform(-.13,.13)
        radius=.12+.021*i
        vs=[]
        for j in range(8):
            v=j/7
            r=.04+.082*rng.random() if j==0 else .071+radius*v**1.81
            w=sin(pi*v)**.76*.069+.001
            y=.46+h*(1.66*v-.71*v*v)-i*.017*v**3
            for k in (-1,0,1):
                vs.append(xyz((r*c+w*k*s,y+w*(1-abs(k))*.51,r*s-k*w*c)))
        faces=[(j*3+k,j*3+k+1,j*3+k+4,j*3+k+3) for j in range(7) for k in (0,1)]
        p.add(vs,faces,rng.choice(["4c753e","234b31","6c9138","386e46","6f9e43"]),smooth=True)
    p.finish("Commons")


def diner():
    p=Part("DiningSet")
    b=p.box
    b(0,.752,0,1.524,.06,.862,"dcc3a2",.016)
    for s in (-1,1):
        for t in (-1,1):
            b(.68*s,.358,.351*t,.041,.717,.041,steel,.008)
            x,z=s*.386,t*.657
            b(x,.443,z,.443,.047,.444,"393237",.018)
            b(x,.685,z+t*.213,.448,.37,.049,"373136",.019,rx=t*.116)
            for i in (-1,1):
                for k in (-1,1):
                    p.rod((x+i*.208,.02,z+k*.224),(x+i*.174,.43,z+k*.17),.015,steel)
    b(0,.838,0,.224,.114,.113,"5f4740",.014)
    b(0,.907,0,.131,.046,.023,white,.005)
    chai(p,.449,.783,.168,ivory)
    p.finish("Café")


def build_furniture():
    sofa("PlumSofa","563440","aa8c84","412734","Café")
    sofa("OliveSofa","b9b262","f1dc91","857933","Library")
    for cafe in (False,True):
        low_table(cafe)
    serving_island()
    cup=Part("Chai")
    chai(cup,0,0,0,"17524c")
    cup.lathe(0,0,0,[(.053,.093),(.054,.097)],"e6b052",24)
    cup.finish("Café")
    coffee()
    study_table()
    chair()
    plant()
    diner()
