// Metres, right handed, Y up. The Blender importer maps +Z to -Y.
// The colour of each part is carried in the OBJ material name as sRGB hex.
#include <array>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <random>
#include <stdexcept>
#include <vector>

namespace fs = std::filesystem;
constexpr double pi = 3.14159265358979323846;
struct Vec {
    double x, y, z;
    Vec operator+(Vec b) const { return {x+b.x, y+b.y, z+b.z}; }
    Vec operator-(Vec b) const { return {x-b.x, y-b.y, z-b.z}; }
    Vec operator*(double f) const { return {f*x, f*y, f*z}; }
    Vec cross(Vec b) const { return {y*b.z-z*b.y, z*b.x-x*b.z, x*b.y-y*b.x}; }
    Vec unit() const {
        double len = std::sqrt(x*x+y*y+z*z);
        if (len < 1e-8) throw std::runtime_error("degenerate strut");
        return *this * (1/len);
    }
};

class Model {
    std::ofstream stream;
    int count = 0;
    int previous = -1;
    int vertex(Vec v) {
        stream << "v " << v.x << " " << v.y << " " << v.z << "\n";
        return ++count;
    }
    void material(int color) {
        if (previous == color) return;
        previous = color;
        stream << "usemtl " << std::hex << std::setfill('0') << std::setw(6)
               << color << std::dec << "\n";
    }
    void face(int a,int b,int c,int d) {
        stream << "f " << a << ' ' << b << ' ' << c << ' ' << d << '\n';
    }
public:
    explicit Model(const fs::path& path):stream(path) {
        stream.exceptions(std::ios::failbit | std::ios::badbit);
        stream << std::fixed << std::setprecision(6);
    }
    void tube(Vec a, Vec b, double r, int c, int n=6) {
        material(c);
        Vec d=(b-a).unit();
        Vec u=d.cross(std::abs(d.y)>.94 ? Vec{1,0,0} : Vec{0,1,0}).unit()*r;
        Vec v=d.cross(u);
        int start=count+1;
        for(auto p:{a,b}) for(int i=0;i<n;i++) {
            double f=2*pi*i/n;
            vertex(p+u*std::cos(f)+v*std::sin(f));
        }
        for(int i=0;i<n;i++) {
            int j=(i+1)%n;
            face(start+i,start+j,start+n+j,start+n+i);
        }
        for(int side:{0,1}) {
            stream << "f";
            for(int i=0;i<n;i++) stream << ' ' << start+side*n+(side?i:n-1-i);
            stream << '\n';
        }
    }
    // The base runs counterclockwise when seen from the top of the prism.
    void prism(std::array<Vec,4> base, Vec height, int color) {
        material(color);
        int a=count+1;
        for(auto p:base) vertex(p);
        for(auto p:base) vertex(p+height);
        face(a+3,a+2,a+1,a);
        face(a+4,a+5,a+6,a+7);
        for(int i=0;i<4;i++) {
            int j=(i+1)%4;
            face(a+i,a+j,a+j+4,a+i+4);
        }
    }
    void decal(double x, double y, double z, double w, double h, int color) {
        material(color);
        int a=count+1;
        vertex({x-w/2,y,z});
        vertex({x+w/2,y,z});
        vertex({x+w/2,y+h,z});
        vertex({x-w/2,y+h,z});
        face(a,a+1,a+2,a+3);
    }
    void box(double x,double y,double z,double w,double h,double d,int color) {
        double b=y-h/2;
        prism({Vec{x-w/2,b,z+d/2}, {x+w/2,b,z+d/2},
               {x+w/2,b,z-d/2}, {x-w/2,b,z-d/2}}, {0,h,0},color);
    }
};

void libraryStair(Model& m) {
    constexpr int steps = 24;
    constexpr double level=4.25, run=2*pi/steps;
    constexpr int enamel=0xf4b92f, bright=0xffdb76, shade=0xa46323;
    auto point=[](double turn,double r,double h) {
        double theta=turn*2*pi;
        return Vec{r*std::cos(theta), h+level*turn, -r*std::sin(theta)};
    };
    m.tube({0,0,0},{0,level+1.04,0},.107,enamel,24);
    m.tube({0,0,0},{0,.095,0},.24,shade,24);
    for(int i=0;i<steps;i++){
        double a=double(i)/steps,b=double(i+1)/steps;
        auto flat=[&](double t,double radius){return point(t,radius,level*(b-t)-.065);};
        m.prism({flat(a,.11),flat(a,1.73),flat(b,1.73),flat(b,.11)}, {0,.065,0},enamel);
        m.tube(point(a,.13,level/steps),point(a,1.74,level/steps),.018,bright);
        m.tube(point(a,1.71,level/steps-.04),point(a,1.71,1.01),.023,enamel,8);
        m.tube(point(a,.106,0),point(a,1.66,level/steps-.05),.028,shade);
        for(int j=0;j<2;j++) {
            double t=a+(b-a)*.5*j,next=t+(b-a)*.5;
            for(double h:{.35,.67,1.02}) m.tube(point(t,1.71,h),point(next,1.71,h),
                h>1?.038:.013,h>1?bright:enamel,8);
            m.tube(point(t,1.704,.005),point(next,1.704,.005),.064,shade,8);
        }
        // Grooved anti-slip strip on each wedge.
        double t=a+.04*run/(2*pi);
        for(double r:{.42,.81,1.2}) m.tube(flat(t,r)+Vec{0,.067,0},
            flat(t,r+.36)+Vec{0,.067,0},.008,shade,4);
    }
}

// Cross-braced, barrel-vaulted auditorium canopy. The two chords and the
// diagonal web follow the same parabola so each tube terminates on a node.
void canopy(Model& m) {
    constexpr int white=0xf7f2e5, rib=0xdadbd4;
    auto roof=[](double z){return 8.28-.0058*z*z;};
    for(int j=0;j<=4;j++){
        double x=-9.6+j*4.8;
        for(int k=0;k<24;k++) {
            double z=k-12;
            for(double h:{0.,-.55}) m.tube({x,roof(z)+h,z},{x,roof(z+1)+h,z+1},.052,white);
            m.tube({x,roof(z)-(k%2)*.55,z},{x,roof(z+1)-((k+1)%2)*.55,z+1},.033,white);
        }
    }
    for(int k=-12;k<=12;k++) {
        double y=roof(k);
        m.tube({-9.63,y,double(k)},{9.63,y,double(k)},.046,rib);
        if(k%4!=0) continue;
        m.tube({-9.63,y-.55,double(k)},{9.63,y-.55,double(k)},.055,white);
        for(int j=0;j<24;j++){
            double x=-9.6+j*.8;
            m.tube({x,y-j%2*.55,double(k)},{x+.8,y-(j+1)%2*.55,double(k)},.029,white);
        }
    }
    for(double x:{-6.35,6.35}) for(double z:{-9.,9.}) {
        Vec joint{x,4.13,z};
        m.tube({x,2.3,z},joint,.147,white,12);
        m.tube({x,2.38,z},{x,2.75,z},.234,rib,12);
        for(double dx:{-1.65,1.65}) for(double dz:{-2.,2.})
            m.tube(joint,{x+dx,roof(z+dz),z+dz},.092,white,8);
    }
    for(int i=0;i<48;i++){
        double z=i*.5-12.;
        m.prism({Vec{-9.74,roof(z+.5)+.04,z+.5},{9.74,roof(z+.5)+.04,z+.5},
                 {9.74,roof(z)+.04,z},{-9.74,roof(z)+.04,z}}, {0,.11,0},0xe8e7de);
        m.box(0,roof(z),z,19.45,.058,.052,white);
    }
}

void fretwork(Model& m) {
    // A repeatable 2.4 m section of the dark timber screens visible above the atrium.
    for(double y:{.03,.57}) {
        m.box(0,y,0,2.4,.06,.085,0x593526);
        m.box(0,y,.047,2.4,.009,.01,0xbf9661);
    }
    for(int k=-2;k<=2;k++){
        double x=k*.48;
        auto p=[=](int i,double radius){
            double a=i*pi/8;
            return Vec{x+radius*std::cos(a),.3+radius*std::sin(a),0};
        };
        for(int j=0;j<16;j++) {
            double r=.24,s=.149;
            m.tube(p(j,j%2?s:r),p(j+1,j%2?r:s),.016,0x69442f,4);
            if(j%2==0) m.tube(p(j,.087),p(j+2,.087),.011,0xb57d45,4);
        }
        if(k<2) m.box(x+.24,.3,0,.024,.49,.051,0x503128);
    }
}

void bookcase(Model& m, int seed) {
    constexpr int jacket[]={0xa45137,0xf3d99d,0x164968,0x5c867b,0xa42c2b,
        0x2d4260,0xe5e1cf,0x282538,0x7b3444,0x16848c,0xb6af9e,0xe0ac42,
        0xc9dcbd,0xeeebd9,0x546997,0x4f5641,0x4774af,0xfcf6e7};
    std::mt19937 rng(seed);
    // Fixed point stream so the shelf is identical with different standard libraries.
    auto rand=[&](){return double(rng())/(1.+rng.max());};
    m.box(0,1.18,-.152,1.56,2.36,.032,0x674938);
    for(double x:{-.764,.764}) m.box(x,1.18,0,.045,2.36,.38,0xece7d8);
    for(int j=0;j<=6;j++){
        double y=.081+j*.374;
        m.box(0,y,0,1.51,.039,.379,0xe7e1d0);
        if(j==6) break;
        int c=0;
        for(double x=-.731;x<.686;){
            double w=.026+.049*rand(),h=.215+.113*rand(),z=.109+.04*rand(),b=y+.021;
            if(rand()>.35 || !c) c=jacket[rng()%std::size(jacket)];
            m.box(x+w*.49,b+h*.5,z-.109,w-.0025,h,.218,c);
            int ink=rand()>.3?0xe2d8b9:0x373638;
            // Visible gilt foil and inventory stickers only need front faces.
            auto stripe=[&](double center,double height,double width,int color) {
                m.decal(x+.49*w,b+center,z+.00085,w*width,height,color);
            };
            stripe(.029,.032,.82,0xe8e7dc);
            if(rand()>.15) stripe(.083,.068+rand()*.031,.21,ink);
            if(rand()>.39) stripe(h-.039,.007,.84,ink);
            x+=w;
        }
    }
    m.box(0,.029,0,1.55,.058,.34,0x60574e);
    m.box(0,2.35,0,1.59,.053,.397,0xfdf5df);
}

int main(int argc,char**argv) {
    if(argc!=2) return 2;
    fs::path out=argv[1];
    fs::create_directories(out);
    Model stair(out/"Spiral.obj"),roof(out/"Canopy.obj"),screen(out/"Screen.obj");
    libraryStair(stair);
    canopy(roof);
    fretwork(screen);
    for(int i=0;i<2;i++){
        Model shelf(out/(i?"StacksB.obj":"StacksA.obj"));
        bookcase(shelf,222+i);
    }
}
