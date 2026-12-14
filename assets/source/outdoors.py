"""Exterior props for the NUTECH / CTTI approach."""
from math import sin, cos, pi
from workshop import Part, xyz
from furniture import steel, bright, iron, walnut, oak, white, ivory


def garden_seat():
    p=Part("GardenSeat")
    b=p.box
    for x in (-.972,.972):
        for z in (-.201,.201):
            p.rod((x,.028,z),(x,.428,z*.8),.032,steel)
            b(x,.031,z,.143,.057,.111,iron,.009)
        p.rod((x,.451,-.22),(x,.451,.227),.039,iron)
    p.rod((-1.247,.405,0),(1.247,.405,0),.058,iron)
    for x in (-.984,-.492,0,.492,.984):
        for j in range(4):
            b(x,.467+.003*j*j,-.138+.106*j,.461,.042,.099,"a8c943",.012)
        b(x,.755,-.22,.462,.51,.066,"9cbe3c",.03,rx=-.22)
        for d in (-.174,.174):
            p.rod((x+d,.482,-.132),(x+d,.91,-.24),.012,steel)
    p.finish("Courtyard")


def park_bench():
    p=Part("Bench")
    b=p.box
    for x in (-.847,.847):
        for r in (-1,1):
            p.rod((x,.053,.221*r),(x,.446,.142*r),.042,iron)
            b(x,.038,.226*r,.146,.076,.144,iron,.015)
        p.rod((x,.432,-.262),(x,.432,.262),.042,iron)
        p.rod((x,.423,-.207),(x,1.015,-.316),.036,iron)
        p.rod((x,.443,.226),(x,.687,.199),.022,iron)
        b(x,.698,0,.068,.049,.514,walnut,.021)
    for j in range(5):
        z=-.21+.109*j
        b(0,.481,z,2.15,.06,.099,oak if j%2 else "93522e",.009)
        for x in (-.847,.847):
            p.rod((x,.508,z),(x,.514,z),.011,steel,6)
    for j in range(3):
        b(0,.644+.143*j,-.192-j*.026,2.15,.127,.066,oak if j%2 else "93522e",.011,rx=-.182)
    p.finish("Courtyard")


def tower():
    p=Part("ClockTower")
    b=p.box
    brick="985f50"
    b(0,.168,0,4.006,.336,3.911,"927668",.044)
    b(0,8.27,0,3.04,16.28,2.83,brick,.051)
    for i in range(8):
        b(0,.33+i*2.25,0,3.11,.123,2.92,ivory,.011)
    for z in (-1.396,1.396):
        for x in (-1.47,1.47):
            b(x,8.13,z,.147,16.16,.134,"764b3f")
        for j in range(9):
            b(1.42-j*.33,17.255,z,.063,1.925,.061,iron)
        for j in range(5):
            b(0,16.426+j*.397,z,2.99,.046,.079,iron)
        # Shallow round crown of the clock structure.
        for j in range(14):
            angle0=pi*j/14
            angle1=pi*(j+1)/14
            p.rod((1.517*cos(angle0),18.14+.64*sin(angle0),z),
                  (1.517*cos(angle1),18.14+.64*sin(angle1),z),.071,steel)
    for s in (-1,1):
        for x in (-1.48,1.48):
            p.rod((x,16.24,s*1.4),(x,18.18,s*1.4),.069,steel)
        origin=1.43*s
        for r,depth,c in ((.562,.044,"5b5350"),(.514,.081,steel),(.46,.103,white)):
            p.rod((0,14.85,origin),(0,14.85,origin+s*depth),r,c,32)
        for i in range(12):
            a=i*pi/6
            b(.382*sin(a),14.85+.382*cos(a),origin+s*.112,.031,.104,.018,iron,rz=-a)
        for t,h in ((pi/3,.208),(-pi/6,.32)):
            p.rod((0,14.85,origin+s*.131),(h*sin(t)*s,14.85+h*cos(t),origin+s*.131),.022,iron)
    for i in range(7):
        b(0,18.22+.554*sin((i+.5)*pi/7),1.307-i*.435,3.04,.069,.078,steel)
    p.finish("Courtyard")


def car():
    p=Part("Saloon")
    b=p.box
    glass="324956"
    tyre="222428"
    # High belt line, raked windscreen, inset twin side panes and trim.
    b(0,.54,0,1.832,.593,4.375,"e4e6e4",.159)
    b(0,.391,0,1.836,.166,4.455,"bec6cb",.067)
    b(0,.833,.025,1.778,.23,4.182,"f1f2f1",.101)
    b(0,1.167,-.142,1.639,.613,1.994,glass,.157)
    b(0,1.467,-.153,1.588,.103,1.932,white,.046)
    b(0,1.17,1.046,1.554,.122,.953,glass,.044,rx=.68)
    b(0,1.155,-1.337,1.554,.123,.871,glass,.038,rx=-.727)
    for s in (-1,1):
        x=s*.77
        p.rod((x,1.478,.69),(x,.862,1.459),.057,"f1f1f1")
        p.rod((x,1.478,-.987),(x,.864,-1.719),.066,"f1f1f1")
        b(s*.812,1.169,-.097,.044,.602,.073,tyre)
        b(s*.825,.941,-.107,.021,.028,2.206,bright)
        b(s*.912,.55,-.095,.029,.017,1.814,iron)
        b(s*.911,.992,.82,.238,.1,.175,"e4e6e4",.039)
        for z in (-.863,.14):
            b(s*.913,.803,z,.024,.038,.173,steel)
        for z in (-1.382,1.398):
            p.rod((s*.715,.339,z),(s*.959,.339,z),.353,tyre,16)
            p.rod((s*.961,.339,z),(s*.975,.339,z),.222,steel,12)
            p.rod((s*.975,.339,z),(s*.987,.339,z),.154,iron,12)
            for i in range(6):
                a=i*pi/3
                p.rod((s*.99,.339,z),(s*.99,.339+.19*sin(a),z+.19*cos(a)),.019,bright,5)
        for z in (-2.16,2.16):
            b(s*.611,.699,z,.467,.142,.095,"ba2f25" if z<0 else "f8ebd8",.039)
            b(s*.792,.705,z*1.019,.067,.096,.029,"dc832d",.011)
    b(0,.637,2.194,.773,.286,.041,tyre,.016)
    for j in range(4):
        b(0,.547+.061*j,2.224,.733,.029,.029,steel)
    for z in (-2.201,2.236):
        b(0,.492,z,.467,.142,.058,"ede3cb")
        b(0,.482,z*1.014,.275,.042,.008,iron)
    p.finish("Courtyard")


def build_outdoors():
    garden_seat()
    park_bench()
    tower()
    car()
