#!/usr/bin/env python3
"""Build data/steeplechase/gross.json (gross anatomy past stations) from the Obeng Gross Practicals photos.
Photos: img/sc/gross-pNN-*.webp (cropped so typed answer sheets are not shown). Image sizes from /tmp/gross_imgs.json
when rebuilding images; otherwise read from the existing gross.json."""
import json, os, sys
# what the station shows: bone, model or cadaveric specimen (Image MCQs shows them under separate tabs)
SPEC={"G01":"cadaver","G02":"cadaver","G04":"cadaver","G05":"cadaver","G06":"cadaver","G20":"cadaver","G08":"model"}
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(R,'data/steeplechase/gross.json')
try: IM={int(k):v for k,v in json.load(open('/tmp/gross_imgs.json')).items()}
except Exception: IM={int(s['image']['key'].split('/p')[1]):s['image'] for s in json.load(open(OUT))['stations']}
def S(k,a,x='',acc=()): return {"k":k,"text":a,"type":"short","answer":x[0],"accept":list(acc),"explain":x[1],"marks":1}
def P(k,a,pts,need,ex): return {"k":k,"text":a,"type":"points","points":pts,"need":need,"marks":need,"answer":"; ".join(pts),"explain":ex}
RECON="The question card is not in this photo. The questions below (in brackets) are the ones usually set for a tagged muscle; the answers follow the class answer sheet, checked against standard texts."
ST=[
 ("G01",1,"thorax","Breasts (mammary glands)","Part (ii) asked you to identify the area shaded red, which cannot be judged reliably from this photo, so it is left out.",[
   S("i","Identify the structures",("Mammary glands (breasts)","These are the breasts (mammary glands) on a model of the anterior chest wall: rounded glandular mounds with a nipple and areola, lying on pectoralis major."),["breasts","breast","mammary glands","mammary gland"]),
   S("iii","Define the vertical extent of the glands depicted",("From the 2nd to the 6th rib","The base of the breast extends vertically from the 2nd to the 6th rib, and horizontally from the lateral border of the sternum to the midaxillary line. The axillary tail (of Spence) extends up into the axilla."),["2nd to 6th ribs","2nd to 6th rib","second to sixth ribs","ribs 2 to 6","2-6"])]),
 ("G02",2,"thorax","Right lung","",[
   S("a","Identify this structure specifically",("Right lung","Three lobes separated by two fissures identify the right lung. Siding: the medial surface faces the heart and the hilum lies on it."),["right lung","lung right"]),
   P("b","State reasons for answer in A above",["Three lobes: superior, middle and inferior","Horizontal fissure separating superior and middle lobes","Oblique fissure separating middle and inferior lobes","Shorter and wider than the left lung","No cardiac notch and no lingula"],2,"The right lung has three lobes and two fissures (horizontal and oblique). It is shorter (the liver pushes the right dome of the diaphragm up) and wider (the heart lies more to the left). The left lung has two lobes, a cardiac notch and a lingula.")]),
 ("G03",4,"ul","Humerus: intertubercular sulcus","",[
   S("a","Identify the area painted",("Intertubercular sulcus (bicipital groove)","The groove between the greater and lesser tubercles at the upper end of the humerus."),["intertubercular sulcus","bicipital groove","intertubercular groove"]),
   S("b","What structure passes through it",("Tendon of the long head of biceps brachii","The tendon of the long head of biceps runs in the groove, in its synovial sheath, held by the transverse humeral ligament. The ascending branch of the anterior circumflex humeral artery also runs in it. Pectoralis major inserts on the lateral lip, teres major on the medial lip and latissimus dorsi in the floor."),["long head of biceps","biceps tendon","tendon of long head of biceps","tendon of the long head of biceps brachii"])]),
 ("G04",5,"thorax","Pectoralis major",RECON,[
   S("a","[Identify the structure tagged D]",("Pectoralis major","The large fan-shaped muscle of the front of the chest, with clavicular and sternocostal heads converging on the humerus."),["pectoralis major"]),
   S("b","[State its nerve supply]",("Lateral and medial pectoral nerves","Lateral pectoral nerve (C5–C7) and medial pectoral nerve (C8–T1). The class sheet lists only the lateral pectoral nerve; standard texts give both."),["lateral pectoral nerve","medial and lateral pectoral nerves","lateral and medial pectoral nerves","pectoral nerves"]),
   P("c","[State its actions]",["Adducts the humerus","Medially rotates the humerus","Clavicular head flexes the arm"],2,"It inserts on the lateral lip of the intertubercular sulcus. It adducts and medially rotates the humerus; the clavicular head also flexes the arm, and the sternocostal head extends the flexed arm.")]),
 ("G05",6,"ll","Rectus femoris",RECON,[
   S("a","[Identify the muscle tagged red]",("Rectus femoris","The only part of quadriceps femoris that crosses the hip, arising from the anterior inferior iliac spine."),["rectus femoris"]),
   S("b","[State its nerve supply]",("Femoral nerve (L2–L4)","Like all of quadriceps, it is supplied by the femoral nerve."),["femoral nerve","femoral"]),
   P("c","[State its actions]",["Extends the leg at the knee","Flexes the thigh at the hip"],2,"Because it crosses both joints, it extends the knee and flexes the hip. Blood supply: lateral circumflex femoral artery.")]),
 ("G06",13,"ll","Vastus lateralis",RECON,[
   S("a","[Identify the muscle tagged red]",("Vastus lateralis","The largest part of quadriceps, on the lateral thigh, arising from the greater trochanter and lateral lip of the linea aspera."),["vastus lateralis"]),
   S("b","[State its nerve supply]",("Femoral nerve (L2–L4)","All four parts of quadriceps are supplied by the femoral nerve."),["femoral nerve","femoral"]),
   S("c","[State its action]",("Extends the leg at the knee","It inserts through the quadriceps tendon on the patella and, via the patellar ligament, the tibial tuberosity. Unlike rectus femoris, it does not cross the hip."),["extends the knee","extension of the knee","extends leg at knee","knee extension"])]),
 ("G07",12,"ul","Scapula: spine","Parts of the question card are cut off in the photo; missing words are shown in [brackets].",[
   S("a","Identify [the area] painted bl[ack]",("Spine of the scapula","The bony ridge across the posterior surface of the scapula, ending laterally as the acromion. It divides the supraspinous from the infraspinous fossa."),["spine of the scapula","spine of scapula","scapular spine"]),
   P("b","What stru[ctures are] related t[o the area] pa[inted]?",["Trapezius (inserts on the upper border of the spine)","Deltoid (arises from the lower border of the spine)","Supraspinatus above and infraspinatus below the spine"],2,"Trapezius inserts on the crest of the spine and deltoid arises from its lower lip, so the spine links the two. Trapezius: spinal accessory nerve. Deltoid: axillary nerve (C5, C6).")]),
 ("G08",14,"abdpel","Male pelvis: urinary bladder","",[
   S("a","Part labelled S is?",("Urinary bladder","On this sagittal male pelvis model, the hollow muscular organ behind the pubic symphysis, above the prostate, is the urinary bladder."),["urinary bladder","bladder"]),
   P("b","List the 4 parts of male urethra",["Preprostatic (intramural) part","Prostatic part","Membranous part","Spongy (penile) part"],4,"The male urethra (about 18–20 cm) runs: preprostatic in the bladder neck, prostatic (widest and most dilatable) through the prostate, membranous (shortest and least dilatable) through the external sphincter, and spongy within the corpus spongiosum to the external urethral orifice (the narrowest point).")]),
 ("G09",15,"ll","Femur","Part (b) asked you to name the part labelled A, which cannot be read reliably in this photo, so it is left out.",[
   S("a","Identify the [bone]",("Femur","The longest and strongest bone of the body: a rounded head on a long neck, greater and lesser trochanters, and two condyles at the lower end."),["femur","thigh bone"])]),
 ("G10",21,"ll","Femur: lesser trochanter","",[
   S("a","Identify the area shaded red",("Lesser trochanter","A conical projection on the posteromedial side of the femur, where the neck joins the shaft."),["lesser trochanter"]),
   S("b","What muscle attaches to the area",("Psoas major (with iliacus, as iliopsoas)","Psoas major and iliacus join as iliopsoas and insert on the lesser trochanter. They flex the thigh at the hip. Iliacus: femoral nerve; psoas major: ventral rami of L1–L3."),["psoas major","iliopsoas","psoas","iliacus and psoas major"])]),
 ("G11",22,"ul","Radius: radial tuberosity","",[
   S("a","Identify th[i]s bone",("Radius","The lateral bone of the forearm: small disc-shaped head at the elbow, wide lower end at the wrist."),["radius"]),
   S("b","State the attachment of the area painted green",("Biceps brachii tendon (on the radial tuberosity)","The green area is the radial tuberosity, just below the neck of the radius. The biceps tendon inserts here, so biceps is a strong supinator as well as a flexor of the elbow. Biceps: musculocutaneous nerve (C5–C7)."),["biceps","biceps brachii","biceps tendon","biceps brachii tendon"])]),
 ("G12",24,"ul","Clavicle","Part (b) asked you to state which side of the body this clavicle comes from, which cannot be judged reliably from this photo, so it is left out.",[
   S("a","Identify th[is] bone",("Clavicle","An S-shaped long bone with a rounded medial (sternal) end and a flat lateral (acromial) end. To side it: the flat end is lateral, the rough surface faces down, and the medial two-thirds curve forward."),["clavicle","collar bone","collarbone"])]),
 ("G13",25,"thorax","Sternal angle","",[
   S("a","Name the area painted red",("Sternal angle (angle of Louis)","The junction of the manubrium and the body of the sternum (manubriosternal joint), felt as a ridge on the front of the chest."),["sternal angle","angle of louis","manubriosternal joint","manubriosternal junction"]),
   P("b","List three events that occur at the area",["The 2nd costal cartilage joins the sternum here","It marks the T4/T5 intervertebral disc level","The trachea divides into the two main bronchi","The arch of the aorta begins and ends","The azygos vein enters the superior vena cava","It divides the superior from the inferior mediastinum","The pulmonary trunk divides","The thoracic duct crosses from right to left"],3,"The plane through the sternal angle and the T4/T5 disc (transverse thoracic plane) is a key landmark. It is also the starting point for counting ribs, since the 2nd costal cartilage joins here.")]),
 ("G14",27,"ll","Hip bone","",[
   S("a","Identify specifically",("Hip bone (os coxae)","The hip bone (innominate bone, os coxae). To side it: the acetabulum faces laterally, the pubis is anterior, and the iliac crest is uppermost."),["hip bone","os coxae","innominate bone","coxal bone","pelvic bone"]),
   P("b","State the 3 bones that formed it",["Ilium","Ischium","Pubis"],3,"The three bones fuse at the acetabulum (through a Y-shaped cartilage) by about 15–17 years.")]),
 ("G15",28,"ul","Humerus: surgical neck","",[
   S("a","Identify the area circled black",("Surgical neck of the humerus","The narrow part just below the tubercles, where the upper end joins the shaft. It is a common fracture site."),["surgical neck","surgical neck of the humerus","surgical neck of humerus"]),
   P("b","State what passes in the area",["Axillary nerve","Posterior circumflex humeral artery"],2,"Both wind round the surgical neck from the quadrangular space. A fracture here can paralyse deltoid and teres minor and leave numbness over the 'regimental badge' area.")]),
 ("G16",29,"thorax","First rib","",[
   S("a","Name this structure specifically",("First rib","The first rib is the shortest, broadest and most curved rib, with flat upper and lower surfaces."),["first rib","1st rib","rib 1"]),
   P("b","List its two significant features",["Scalene tubercle (for scalenus anterior)","Groove for the subclavian artery (behind the tubercle)","Groove for the subclavian vein (in front of the tubercle)","Single facet on the head","Broad, flat and most curved of all ribs"],2,"The scalene tubercle on the inner border separates the groove for the subclavian vein (in front) from the groove for the subclavian artery and lower trunk of the brachial plexus (behind).")]),
 ("G17",30,"ul","Clavicle: subclavius","",[
   S("i","Identify this bone",("Clavicle","An S-shaped long bone between the sternum and the acromion."),["clavicle","collar bone","collarbone"]),
   S("ii","Identify the muscle",("Subclavius","The red area runs along the groove on the inferior surface of the middle third of the clavicle, where subclavius inserts. It steadies the clavicle and cushions the subclavian vessels in a fracture."),["subclavius"]),
   S("iii","What is its nerve supply",("Nerve to subclavius (C5, C6)","A branch of the upper trunk of the brachial plexus. It may give an accessory phrenic nerve."),["nerve to subclavius","subclavian nerve","nerve to the subclavius"])]),
 ("G18",32,"ul","Ulna: trochlear notch","",[
   S("a","Identify this bone",("Ulna","The medial bone of the forearm, with a large hook-shaped upper end (olecranon and coronoid process)."),["ulna","ulnar"]),
   S("b","Identify the area painted red",("Trochlear notch","The deep notch between the olecranon and the coronoid process, which grips the trochlea of the humerus at the elbow joint."),["trochlear notch","semilunar notch"])]),
 ("G19",37,"back","Lumbar vertebra","",[
   S("a","Identify this structure",("Lumbar vertebra","A large kidney-shaped body with no costal facets and no foramina transversaria identifies a lumbar vertebra."),["lumbar vertebra","lumbar vertebrae","lumbar"]),
   P("b","List two reasons for your answer in (a) above",["Large, kidney-shaped body","No costal facets on the body","No foramen transversarium in the transverse processes","Short, thick, quadrilateral (hatchet-shaped) spinous process","Mammillary processes on the superior articular processes","Triangular vertebral foramen"],2,"Compare: cervical vertebrae have foramina transversaria and bifid spines; thoracic vertebrae have costal facets and long downward-sloping spines.")]),
 ("G20",43,"abdpel","Liver: gallbladder and quadrate lobe","",[
   S("a","Identify the structure tagged green",("Gallbladder","On the visceral surface of the liver, in its fossa to the right of the quadrate lobe."),["gallbladder","gall bladder"]),
   S("b","Identify the structure tagged red",("Quadrate lobe","The quadrate lobe lies between the gallbladder fossa and the fissure for the ligamentum teres, in front of the porta hepatis. Functionally it belongs to the left liver."),["quadrate lobe","quadrate lobe of liver"])]),
 ("G21",44,"ul","Humerus: medial epicondyle","",[
   S("a","Identify the area painted red",("Medial epicondyle","The prominent bony projection on the medial side of the lower end of the humerus (the 'funny bone')."),["medial epicondyle","medial epicondyle of humerus"]),
   P("b","Identify the structures related to this area",["Common flexor origin (pronator teres, flexor carpi radialis, palmaris longus, FDS, flexor carpi ulnaris)","Ulnar nerve (in the groove behind it)","Ulnar collateral ligament of the elbow"],2,"The superficial forearm flexors arise from it by the common flexor tendon (inflamed in 'golfer's elbow'). The ulnar nerve runs behind it and can be injured in a fracture.")]),
 ("G22",45,"hn","Mandible: mandibular foramen","Part B asked for the structure related to the area marked black, which cannot be judged reliably from this photo, so it is left out.",[
   S("A","Identify one structure that passes through the opening indicated by the hook D",("Inferior alveolar nerve (or artery or vein)","The hook passes through the mandibular foramen on the inner surface of the ramus. The inferior alveolar nerve (from V3), artery and vein enter here to supply the lower teeth; the lingula in front is where the sphenomandibular ligament attaches. Dentists inject here to block the nerve."),["inferior alveolar nerve","inferior alveolar artery","inferior alveolar vein","inferior alveolar vessels"])]),
]
SYS=[{"id":"ul","title":"Upper limb","emo":"💪"},{"id":"ll","title":"Lower limb","emo":"🦵"},{"id":"thorax","title":"Thorax","emo":"🫁"},{"id":"abdpel","title":"Abdomen & pelvis","emo":"🫃"},{"id":"back","title":"Back","emo":"🦴"},{"id":"hn","title":"Head & neck","emo":"🧠"}]
out=[]
for i,(sid,p,sys_,name,lead,qs) in enumerate(ST):
  im=IM[p]; image={k:im[k] for k in ('key','src','w','h','src2x','w2x') if k in im}
  out.append({"id":"GP-"+sid,"spec":SPEC.get(sid,"bone"),"system":sys_,"set":"gset-1","order":i,"title":f"Station {i+1}","lead":lead,"image":image,"pointers":[],"questions":qs,"name":name})
json.dump({"note":"Gross anatomy past stations, from the Obeng Gross Practicals photos. Built by editor/sc-gross.py. Typed answer sheets are cropped out of the photos.","systems":SYS,"sets":[{"id":"gset-1","title":"Past Set 1"}],"stations":out},open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
print(len(out),'stations')
