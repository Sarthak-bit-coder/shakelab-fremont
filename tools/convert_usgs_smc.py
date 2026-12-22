import sys,json,os,glob,re
src,out=sys.argv[1],sys.argv[2]
def read(p):
    L=open(p,errors='replace').read().split('\n')
    txt=L[:11];ints=[int(L[11+i][j*10:j*10+10]) for i in range(6) for j in range(8)]
    reals=[float(L[17+i][j*15:j*15+15]) for i in range(10) for j in range(5)]
    n=ints[16];nc=ints[15];sr=reals[1];d=[]
    k=27+nc
    while len(d)<n:
        line=L[k];k+=1
        for j in range(0,len(line.rstrip()),10):
            s=line[j:j+10].strip()
            if s: d.append(float(s))
    m=re.search(r'(?i)station = (.*?) component=\s*(\S+)',txt[5]);
    return dict(station=m.group(1).strip(),component=m.group(2),sr=sr,n=n,acc_cm_s2=d[:n],pk=float(txt[6].split('pk')[1].split('=')[1]))
want={'2261':'Fremont, Emerson Court','0430':'Hayward City Hall, ground north','4053':'Sunnyvale, Colton Ave','2803':'Anderson Dam, downstream','0605':'Palo Alto VA Hospital, basement','0111':'San Francisco, Fire Station 17','2895':'Emeryville, 6363 Christie Ave','0853':'Palo Alto VA Hospital Bldg 1, roof (7th floor)'}
recs=[]
for inst,name in want.items():
    for p in sorted(glob.glob(f'{src}/{inst}?.smc')):
        r=read(p)
        if r['component'].lower()=='up':continue
        import math
        pga=max(abs(x) for x in r['acc_cm_s2'])/981
        # downsample 200->100 Hz by 2-point average (anti-alias light), m/s^2 rounded
        a=r['acc_cm_s2'];ds=[round((a[i]+a[i+1])/200,4) for i in range(0,len(a)-1,2)]
        recs.append(dict(id=f'{inst}{os.path.basename(p)[4]}',name=name,usgsStationName=r['station'],recorder='SMA-1 '+inst.lstrip('0'),component_deg=r['component'],sampleRateHz=100,units='m/s^2',pga_g=round(pga,3),durationS=round(len(ds)/100,2),acc=ds))
        print(inst,name,r['component'],r['sr'],r['n'],'pga g',round(pga,3),'pk',r['pk'])
os.makedirs(out,exist_ok=True)
meta=dict(event='1989 Loma Prieta earthquake, M6.9 (USGS moment magnitude 6.94), 1989-10-18 00:04 UTC',source='USGS National Strong-Motion Project, corrected accelerograms (vol_2), https://escweb.wr.usgs.gov/nsmp-data/data_sets/891018_1.html',citation='Brady, A.G., and Mork, P.N., 1990, Loma Prieta, California, earthquake October 18 (GMT), 1989; processed strong-motion records, volume 1: USGS Open-File Report 90-247. Maley, R., and others, 1989, USGS Open-File Report 89-568.',license='USGS-authored data; US Government works are generally public domain. Credit USGS as the source.',processing='Original 200 samples/s corrected acceleration in cm/s^2, converted to m/s^2 and downsampled to 100 samples/s by averaging pairs. Horizontal components only.',records=recs)
json.dump(meta,open(f'{out}/loma-prieta-1989.json','w'),separators=(',',':'))
