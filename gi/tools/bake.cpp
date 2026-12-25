// 家の中の光（跳ね返りも含む）を、12.5cm ごとの点で計算する
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <string>
#include <algorithm>
#include <cstdint>
#include <cstring>
#include <omp.h>
#include <chrono>
using namespace std;
struct V{float x,y,z;V(float a=0,float b=0,float c=0):x(a),y(b),z(c){} V operator+(V o)const{return{x+o.x,y+o.y,z+o.z};}V operator-(V o)const{return{x-o.x,y-o.y,z-o.z};}V operator*(float s)const{return{x*s,y*s,z*s};}V operator*(V o)const{return{x*o.x,y*o.y,z*o.z};}float&operator[](int i){return(&x)[i];}float operator[](int i)const{return(&x)[i];}};
static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};} static float len(V a){return sqrtf(dot(a,a));} static V nrm(V a){float l=len(a);return l>0?a*(1/l):a;}
static float lum(V c){return .2126f*c.x+.7152f*c.y+.0722f*c.z;}
struct T{V a,e1,e2,n;int m;}; vector<T> tri; vector<V> alb; vector<char> glass;
struct N{V lo,hi;int l,c;}; vector<N> nd; // l=left child or first; c=count
static void grow(V&lo,V&hi,V p){for(int i=0;i<3;i++){lo[i]=min(lo[i],p[i]);hi[i]=max(hi[i],p[i]);}}
struct B{V lo,hi,c;int i;};
static void build(int ni,vector<B>&b,int s,int e){V lo(1e9,1e9,1e9),hi(-1e9,-1e9,-1e9),cl=lo,ch=hi;for(int i=s;i<e;i++){grow(lo,hi,b[i].lo);grow(lo,hi,b[i].hi);grow(cl,ch,b[i].c);}
 nd[ni].lo=lo;nd[ni].hi=hi;int n=e-s;auto leaf=[&]{nd[ni].l=s;nd[ni].c=n;};if(n<=2){leaf();return;}
 int bx=-1,bk=0;float best=1e30f;const int K=24;auto ar=[](V l,V h){V d=h-l;return d.x*d.y+d.y*d.z+d.z*d.x;};
 for(int ax=0;ax<3;ax++){float w=ch[ax]-cl[ax];if(w<1e-6f)continue;V L[K],H[K];int C[K]={0};for(int k=0;k<K;k++){L[k]=V(1e9,1e9,1e9);H[k]=V(-1e9,-1e9,-1e9);}
  for(int i=s;i<e;i++){int k=min(K-1,int((b[i].c[ax]-cl[ax])/w*K));C[k]++;grow(L[k],H[k],b[i].lo);grow(L[k],H[k],b[i].hi);}
  float RA[K];int RC[K];V l(1e9,1e9,1e9),h(-1e9,-1e9,-1e9);int c=0;for(int k=K-1;k>0;k--){if(C[k]){grow(l,h,L[k]);grow(l,h,H[k]);}c+=C[k];RA[k]=c?ar(l,h):0;RC[k]=c;}
  l=V(1e9,1e9,1e9);h=V(-1e9,-1e9,-1e9);c=0;for(int k=0;k<K-1;k++){if(C[k]){grow(l,h,L[k]);grow(l,h,H[k]);}c+=C[k];if(!c||!RC[k+1])continue;float q=ar(l,h)*c+RA[k+1]*RC[k+1];if(q<best){best=q;bx=ax;bk=k;}}}
 if(bx<0||(best>=ar(lo,hi)*n&&n<=6)){leaf();return;}float w=ch[bx]-cl[bx];int m=partition(b.begin()+s,b.begin()+e,[&](const B&q){return min(K-1,int((q.c[bx]-cl[bx])/w*K))<=bk;})-b.begin();if(m==s||m==e){m=(s+e)/2;}
 int l=nd.size();nd.push_back({});nd.push_back({});nd[ni].l=l;nd[ni].c=0;build(l,b,s,m);build(l+1,b,m,e);}
struct Hit{float t;int id;float tr;};
// 不透明の面までの距離。途中のガラスは tr に透過率を掛けて通り抜ける（ガラスは箱なので表と裏で2回）
static Hit trace(V o,V d,float tmax){V inv(1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z));Hit h{tmax,-1,1};int st[64],sp=0;st[sp++]=0;float gt[24];int gn=0;
 auto box=[&](const N&n){float t0=0,t1=h.t;for(int i=0;i<3;i++){float a=(n.lo[i]-o[i])*inv[i],b=(n.hi[i]-o[i])*inv[i];if(a>b)swap(a,b);t0=max(t0,a);t1=min(t1,b);}return t0<=t1?t0:1e30f;};
 while(sp){const N&n=nd[st[--sp]];if(n.c){for(int i=n.l;i<n.l+n.c;i++){const T&q=tri[i];V p=cross(d,q.e2);float det=dot(q.e1,p);if(fabsf(det)<1e-12f)continue;float iv=1/det;V s=o-q.a;float u=dot(s,p)*iv;if(u<0||u>1)continue;V r=cross(s,q.e1);float v=dot(d,r)*iv;if(v<0||u+v>1)continue;float t=dot(q.e2,r)*iv;if(t<1e-4f||t>=h.t)continue;if(glass[q.m]){if(gn<24)gt[gn++]=t;}else{h.t=t;h.id=i;}}}
  else{float a=box(nd[n.l]),b=box(nd[n.l+1]);if(a<b){if(b<1e29f)st[sp++]=n.l+1;if(a<1e29f)st[sp++]=n.l;}else{if(a<1e29f)st[sp++]=n.l;if(b<1e29f)st[sp++]=n.l+1;}}}
 for(int i=0;i<gn;i++)if(gt[i]<h.t)h.tr*=0.89f;return h;}
// 格子
const float CS=0.125f;const int NX=86,NY=56,NZ=75;const V G0(-5.3125f,0.03f,-4.6f);const int NV=NX*NY*NZ;
static int vi(int x,int y,int z){return x+NX*(y+NY*z);} static V pos(int x,int y,int z){return G0+V(x*CS,y*CS,z*CS);}
struct Vol{vector<V> c,d;Vol():c(NV),d(NV){}}; // c=平均の放射輝度、d=向き（輝度×方向の平均、輝度のみ）
static vector<uint8_t> valid;
static float geom(V d,float l0,V n){if(l0<1e-9f)return 0;float ln=len(d);float r=min(.97f,ln/l0);float q=ln>1e-9f?.5f*(1+dot(d,n)/ln):.5f;float p=1+2*r,a=(1-r)/(1+r);return a+(1-a)*(p+1)*powf(max(q,0.f),p);}
static V irr(const Vol&v,V p,V n){V g=(p+n*CS-G0)*(1/CS);int x=floorf(g.x),y=floorf(g.y),z=floorf(g.z);if(x<0||y<0||z<0||x>=NX-1||y>=NY-1||z>=NZ-1)return V(-1,0,0);float fx=g.x-x,fy=g.y-y,fz=g.z-z;V c,d;for(int k=0;k<8;k++){float w=((k&1)?fx:1-fx)*((k&2)?fy:1-fy)*((k&4)?fz:1-fz);int i=vi(x+(k&1),y+((k>>1)&1),z+(k>>2));c=c+v.c[i]*w;d=d+v.d[i]*w;}return c*geom(d,lum(c),n);} // E/π
// 光の届き（影の地図）
struct Map{V r,u,f;float w;int n;vector<float> op,gl;V c;
 void make(V dir,V ctr,float half,int res){f=dir;u=nrm(cross(fabsf(f.y)<.9f?V(0,1,0):V(1,0,0),f));r=cross(f,u);w=half;n=res;c=ctr;op.assign(n*n,0);gl.assign(n*n,1);
 #pragma omp parallel for schedule(dynamic,16)
  for(int y=0;y<n;y++)for(int x=0;x<n;x++){V o=c+r*(((x+.5f)/n*2-1)*w)+u*(((y+.5f)/n*2-1)*w)+f*60;Hit h=trace(o,f*-1,200);op[y*n+x]=60-h.t;gl[y*n+x]=h.tr;}}
 float vis(V p)const{V q=p-c;float a=(dot(q,r)/w+1)*.5f*n,b=(dot(q,u)/w+1)*.5f*n;int x=a,y=b;if(a<0||b<0||x>=n||y>=n)return 1;float h=dot(q,f);return h>=op[y*n+x]-0.03f?gl[y*n+x]:0;}};
struct Lamp{V p,dir;int cone;float lm;int room;float half;}; // cone:0 全方向 1 下向き(cos^n) 2 上向き/壁向きの半球
static uint32_t rs(uint32_t&s){s^=s<<13;s^=s>>17;s^=s<<5;return s;} static float rf(uint32_t&s){return (rs(s)>>8)*(1.f/16777216.f);}
static double now(){return chrono::duration<double>(chrono::steady_clock::now().time_since_epoch()).count();}
static vector<float> sky;const int SW=1024,SH=512; static V skyc(V d){float u=atan2f(d.z,d.x)/(2*M_PI)+.5f,v=asinf(max(-1.f,min(1.f,d.y)))/M_PI+.5f;int x=min(SW-1,int(u*SW)),y=min(SH-1,int((1-v)*SH));const float*q=&sky[(y*SW+x)*3];return V(q[0],q[1],q[2]);}
template<class X> static vector<X> rd(const char*f){FILE*h=fopen(f,"rb");fseek(h,0,SEEK_END);long n=ftell(h);rewind(h);vector<X> v(n/sizeof(X));if(fread(v.data(),1,n,h)!=(size_t)n)exit(1);fclose(h);return v;}
int main(int ac,char**av){int R=ac>1?atoi(av[1]):256;double t0=now();
 auto raw=rd<float>("tris.bin");auto mt=rd<float>("mats.bin");sky=rd<float>("sky.bin");auto suns=rd<float>("suns.bin");auto lp=rd<float>("lamps.bin");
 for(size_t i=0;i<mt.size();i+=4){alb.push_back(V(min(.82f,mt[i]),min(.82f,mt[i+1]),min(.82f,mt[i+2])));glass.push_back(mt[i+3]>0);}
 vector<T> src;vector<B> bb;for(size_t i=0;i<raw.size();i+=10){V a(raw[i],raw[i+1],raw[i+2]),b(raw[i+3],raw[i+4],raw[i+5]),c(raw[i+6],raw[i+7],raw[i+8]);V n=cross(b-a,c-a);if(len(n)<1e-12f)continue;B q;q.lo=V(1e9,1e9,1e9);q.hi=V(-1e9,-1e9,-1e9);grow(q.lo,q.hi,a);grow(q.lo,q.hi,b);grow(q.lo,q.hi,c);q.c=(q.lo+q.hi)*.5f;q.i=src.size();src.push_back({a,b-a,c-a,nrm(n),(int)raw[i+9]});bb.push_back(q);}
 nd.reserve(src.size()*2);nd.push_back({});build(0,bb,0,bb.size());for(auto&q:bb)tri.push_back(src[q.i]);fprintf(stderr,"bvh %zu tris %.1fs\n",tri.size(),now()-t0);
 vector<V> dirs(R);for(int i=0;i<R;i++){float y=1-2*(i+.5f)/R,r=sqrtf(1-y*y),a=i*2.399963f;dirs[i]=V(cosf(a)*r,y,sinf(a)*r);}
 vector<float> HT((size_t)NV*R);vector<int> HI((size_t)NV*R);vector<uint8_t> HG((size_t)NV*R);valid.assign(NV,1);vector<float> rot(NV*3);vector<float> mind(NV);
 auto rdir=[&](int i,int k){const float*a=&rot[i*3];V d=dirs[k];float c=cosf(a[0]),s=sinf(a[0]);d=V(c*d.x+s*d.z,d.y,-s*d.x+c*d.z);c=cosf(a[1]);s=sinf(a[1]);d=V(d.x,c*d.y-s*d.z,s*d.y+c*d.z);c=cosf(a[2]);s=sinf(a[2]);return V(c*d.x-s*d.y,s*d.x+c*d.y,d.z);};
 #pragma omp parallel for schedule(dynamic,64)
 for(int i=0;i<NV;i++){uint32_t s=i*2654435761u+77;for(int k=0;k<5;k++)rs(s);for(int k=0;k<3;k++)rot[i*3+k]=rf(s)*6.2831853f;int x=i%NX,y=i/NX%NY,z=i/NX/NY;V p=pos(x,y,z);int back=0,tot=0;float md=1e9;for(int k=0;k<R;k++){V d=rdir(i,k);Hit h=trace(p,d,200);size_t q=(size_t)i*R+k;HT[q]=h.t;HI[q]=h.id;HG[q]=(uint8_t)(h.tr*255);if(h.id>=0){tot++;md=min(md,h.t);if(dot(tri[h.id].n,d)>0)back++;}}
  mind[i]=md;if(back>R*0.3f)valid[i]=0;}
 int nv=0;for(auto a:valid)nv+=a;fprintf(stderr,"primary %.1fs valid %d/%d\n",now()-t0,nv,NV);
 // 隣の点が見えるか（ならしに使う）
 vector<uint8_t> link(NV,0);
 #pragma omp parallel for
 for(int i=0;i<NV;i++){if(!valid[i])continue;int c[3]={i%NX,i/NX%NY,i/NX/NY};V p=pos(c[0],c[1],c[2]);const int st[3]={1,NX,NX*NY},mx[3]={NX,NY,NZ};for(int a=0;a<3;a++)if(c[a]+1<mx[a]&&valid[i+st[a]]){V d;d[a]=1;Hit h=trace(p,d,CS);if(h.id<0&&h.tr>.99f)link[i]|=1<<a;}}
 auto smooth=[&](Vol&v,int it){Vol o;const int st[3]={1,NX,NX*NY};while(it--){
 #pragma omp parallel for
  for(int i=0;i<NV;i++){V c=v.c[i]*2,d=v.d[i]*2;float w=2;for(int a=0;a<3;a++){if(link[i]>>a&1){c=c+v.c[i+st[a]];d=d+v.d[i+st[a]];w++;}if(i>=st[a]&&(link[i-st[a]]>>a&1)){c=c+v.c[i-st[a]];d=d+v.d[i-st[a]];w++;}}o.c[i]=c*(1/w);o.d[i]=d*(1/w);}swap(v.c,o.c);swap(v.d,o.d);}};
 auto fill=[&](Vol&v){vector<uint8_t> ok=valid;for(int it=0;it<3;it++){vector<uint8_t> nk=ok;
 #pragma omp parallel for
  for(int i=0;i<NV;i++){if(ok[i])continue;int X=i%NX,Y=i/NX%NY,Z=i/NX/NY;V c,d;float w=0;for(int dz=-1;dz<=1;dz++)for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++){int a=X+dx,b=Y+dy,e=Z+dz;if(a<0||b<0||e<0||a>=NX||b>=NY||e>=NZ)continue;int j=vi(a,b,e);if(!ok[j])continue;int m=abs(dx)+abs(dy)+abs(dz);float q=m==1?1:m==2?.25f:.1f;c=c+v.c[j]*q;d=d+v.d[j]*q;w+=q;}if(w>0){v.c[i]=c*(1/w);v.d[i]=d*(1/w);nk[i]=1;}}ok=nk;}};
 // 1つの光について：直接の光 dl(点,法線) と、外れた光線の明るさ miss(向き) から、跳ね返りを繰り返して計算
 auto solve=[&](auto dl,auto miss,int its,int sm,const char*name,bool norec=false){Vol v,o;vector<V> base;
  // 直接分は最初に1回だけ計算（放射輝度）
  vector<float> D((size_t)NV*R*3);
 #pragma omp parallel for schedule(dynamic,64)
  for(int i=0;i<NV;i++){if(!valid[i])continue;V p=pos(i%NX,i/NX%NY,i/NX/NY);for(int k=0;k<R;k++){size_t q=(size_t)i*R+k;V d=rdir(i,k);V L;float g=HG[q]/255.f;if(HI[q]<0)L=miss(d)*g;else{const T&t=tri[HI[q]];V n=dot(t.n,d)>0?t.n*-1:t.n;L=alb[t.m]*dl(p+d*HT[q]+n*.004f,n)*(g/M_PI);}D[q*3]=L.x;D[q*3+1]=L.y;D[q*3+2]=L.z;}}
  for(int it=0;it<its;it++){
 #pragma omp parallel for schedule(dynamic,64)
   for(int i=0;i<NV;i++){if(!valid[i]){o.c[i]=o.d[i]=V();continue;}V p=pos(i%NX,i/NX%NY,i/NX/NY);V c,e;for(int k=0;k<R;k++){size_t q=(size_t)i*R+k;V d=rdir(i,k);V L(D[q*3],D[q*3+1],D[q*3+2]);if(it&&HI[q]>=0){const T&t=tri[HI[q]];V n=dot(t.n,d)>0?t.n*-1:t.n;V E=irr(v,p+d*HT[q],n);if(E.x>=0)L=L+alb[t.m]*E*(HG[q]/255.f);else if(it)L=L+alb[t.m]*miss(V(0,1,0))*(.5f*(HG[q]/255.f));}c=c+L;e=e+d*lum(L);}o.c[i]=c*(1.f/R);o.d[i]=e*(1.f/R);}
   smooth(o,sm);fill(o);swap(v.c,o.c);swap(v.d,o.d);}
  (void)norec;return v;};
 auto save=[&](Vol&v,string n){FILE*f=fopen(("out/"+n+".f32").c_str(),"wb");fwrite(v.c.data(),12,NV,f);fwrite(v.d.data(),12,NV,f);fclose(f);double m=0;for(auto&c:v.c)m+=lum(c);fprintf(stderr,"%s mean %.4f  %.1fs\n",n.c_str(),m/NV,now()-t0);};
 {FILE*f=fopen("out/valid.u8","wb");fwrite(valid.data(),1,NV,f);fclose(f);}
 string only=ac>2?av[2]:"";
 if(only.empty()||only=="sky"){auto v=solve([](V,V){return 0.f;},[](V d){return skyc(d);},7,2,"sky");save(v,"sky");}
 if(only.empty()||only[0]=='s'){for(size_t s=0;s<suns.size()/3;s++){if(only.size()&&only!="sun"&&only!="s"+to_string(s))continue;V dir=nrm(V(suns[s*3],suns[s*3+1],suns[s*3+2]));Map m;m.make(dir,V(0,2,0),14,2800);auto v=solve([&](V p,V n){float c=dot(n,dir);return c>0?c*m.vis(p):0.f;},[](V){return V();},7,3,"sun");save(v,"sun"+to_string(s));}}
 if(only.empty()||only=="lamps"){ // 部屋ごとの照明。直接の光も入れる
  int rooms=0;for(size_t i=0;i<lp.size();i+=10)rooms=max(rooms,(int)lp[i+9]+1);
  for(int r=0;r<rooms;r++){struct LL{V p,d;int k;float I;vector<float> dep;};vector<LL> L;const int F=128;
   for(size_t i=0;i<lp.size();i+=10)if((int)lp[i+9]==r){LL a;a.p=V(lp[i],lp[i+1],lp[i+2]);a.d=V(lp[i+3],lp[i+4],lp[i+5]);a.k=lp[i+6];a.I=lp[i+7];L.push_back(a);}
   if(L.empty())continue;
   auto face=[&](V d,int&f,float&u,float&v){float x=fabsf(d.x),y=fabsf(d.y),z=fabsf(d.z);if(x>=y&&x>=z){f=d.x>0?0:1;u=d.y/x;v=d.z/x;}else if(y>=z){f=d.y>0?2:3;u=d.x/y;v=d.z/y;}else{f=d.z>0?4:5;u=d.x/z;v=d.y/z;}};
   for(auto&a:L){a.dep.assign(6*F*F,0);
 #pragma omp parallel for collapse(2)
    for(int f=0;f<6;f++)for(int j=0;j<F;j++)for(int i=0;i<F;i++){float u=(i+.5f)/F*2-1,v=(j+.5f)/F*2-1;V d=f<2?V(f?-1:1,u,v):f<4?V(u,f==3?-1:1,v):V(u,v,f==5?-1:1);d=nrm(d);a.dep[(f*F+j)*F+i]=trace(a.p,d,60).t;}}
   auto I=[&](const LL&a,V d){float c=dot(d,a.d);if(a.k==0)return a.I/(4*(float)M_PI);if(a.k==1){return c>0?a.I*(2.2f+1)/(2*(float)M_PI)*powf(c,2.2f):0.f;}return c>0?a.I/(float)M_PI*c:0.f;};
   auto arrive=[&](const LL&a,V p,V&d){d=a.p-p;float l=len(d);d=d*(1/max(l,1e-4f));int f;float u,v;V q=d*-1;face(q,f,u,v);int i=min(F-1,int((u+1)*.5f*F)),j=min(F-1,int((v+1)*.5f*F));if(a.dep[(f*F+j)*F+i]<l*.985f-.03f)return 0.f;return I(a,q)/max(l*l,.04f);};
   auto v=solve([&](V p,V n){float s=0;for(auto&a:L){V d;float e=arrive(a,p,d);float c=dot(n,d);if(c>0)s+=e*c;}return s;},[](V){return V();},6,2,"lamp");
   // 直接の光を足す（点の中で 4×4×4 か所の平均）
   Vol dv;
 #pragma omp parallel for schedule(dynamic,64)
   for(int i=0;i<NV;i++){if(!valid[i])continue;V p=pos(i%NX,i/NX%NY,i/NX/NY);float s=0;V dd;for(int k=0;k<27;k++){V q=p+V((k%3-1)*CS*.33f,(k/3%3-1)*CS*.33f,(k/9-1)*CS*.33f);for(auto&a:L){V d;float e=arrive(a,q,d);s+=e;dd=dd+d*e;}}dv.c[i]=V(s,s,s)*(1/(27*4*(float)M_PI));dv.d[i]=dd*(1/(27*4*(float)M_PI));}
   fill(dv);for(int i=0;i<NV;i++){v.c[i]=v.c[i]+dv.c[i];v.d[i]=v.d[i]+dv.d[i];}save(v,"lamp"+to_string(r));}}
}
