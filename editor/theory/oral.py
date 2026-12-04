import os, sys; sys.path.insert(0, os.path.dirname(__file__))
from _h import S, P

ST = [
("Tongue: motor supply",
 "You ask a patient to stick out his tongue. It goes out, but points to the left. On the left side it looks wasted and wrinkled.",
 [S("a", "Which nerve is damaged?", "Left hypoglossal nerve (CN XII)", "The tongue points towards the side of a hypoglossal nerve injury. Wasting and fasciculation show it is a lower motor neuron lesion.", ["left hypoglossal nerve", "hypoglossal nerve", "left hypoglossal", "hypoglossal", "cn xii", "left cn xii"]),
  S("b", "Which muscle sticks the tongue out?", "Genioglossus", "Each genioglossus pulls the back of the tongue forward and pushes the tip towards the opposite side. When the left one is weak, the healthy right muscle pushes the tongue over to the left.", ["genioglossus"]),
  S("c", "Which muscle of the tongue is NOT supplied by this nerve?", "Palatoglossus", "Palatoglossus is supplied by the vagus through the pharyngeal plexus, like the other palate muscles (except tensor veli palatini). All the other tongue muscles, intrinsic and extrinsic, are supplied by the hypoglossal nerve.", ["palatoglossus"]),
  P("d", "Name the extrinsic muscles of the tongue", ["Genioglossus", "Hyoglossus", "Styloglossus", "Palatoglossus"], 4, "Their names give their attachments: chin (genio-), hyoid, styloid process and palate. Styloglossus pulls the tongue up and back; hyoglossus pushes it down.")]),

("Tongue: sensation and taste",
 "Picture the upper surface of the tongue. A V-shaped groove points backwards, dividing the front two-thirds from the back third. A small pit sits at the point of the V, and a row of large round bumps lies just in front of the groove.",
 [S("a", "Name the large round bumps in front of the groove", "Vallate (circumvallate) papillae", "There are about 8–12 vallate papillae, each surrounded by a trench whose walls carry taste buds. They are supplied by the glossopharyngeal nerve, even though they lie just in front of the groove.", ["vallate papillae", "circumvallate papillae", "vallate", "circumvallate"]),
  P("b", "Which nerves supply the front two-thirds?", ["General sensation: lingual nerve (V3)", "Taste: chorda tympani (facial nerve, VII), carried by the lingual nerve"], 2, "Catch: the lingual nerve carries the chorda tympani fibres, so cutting the lingual nerve loses both touch and taste in the front two-thirds."),
  S("c", "Which nerve carries both general sensation and taste from the back third?", "Glossopharyngeal nerve (CN IX)", "The glossopharyngeal nerve. The small area near the epiglottis is supplied by the internal laryngeal branch of the vagus.", ["glossopharyngeal nerve", "glossopharyngeal", "cn ix", "ix"]),
  S("d", "Name the small pit at the point of the V", "Foramen caecum", "The foramen caecum marks where the thyroid gland began to grow down in the embryo (the thyroglossal duct). Thyroid tissue left here forms a lingual thyroid.", ["foramen caecum", "foramen cecum"])]),

("Tongue: lymph drainage",
 "A man who smokes and chews tobacco has a small ulcerated cancer on his tongue. The surgeon examines the neck for spread.",
 [S("a", "If the cancer is on the tip of the tongue, which nodes are first affected?", "Submental nodes", "The tip drains to the submental nodes, under the chin, and from there to the deep cervical nodes.", ["submental nodes", "submental", "submental lymph nodes"]),
  S("b", "If it is on the side of the front two-thirds?", "Submandibular nodes", "The sides of the front two-thirds drain to the submandibular nodes on the same side. The back third drains straight to the deep cervical (jugulodigastric) nodes.", ["submandibular nodes", "submandibular", "submandibular lymph nodes"]),
  P("c", "Explain why a cancer near the midline of the tongue is especially dangerous", ["Lymph from the middle of the tongue can drain to nodes on both sides", "So both sides of the neck must be checked and treated"], 1, "The lymph vessels of the two halves meet across the midline, especially at the back. The lateral parts drain to their own side only."),
  S("d", "Which deep cervical node, below the angle of the mandible, is the main node for the tonsil and back of the tongue?", "Jugulodigastric node", "The jugulodigastric node lies where the posterior belly of the digastric crosses the internal jugular vein. It is the node that swells with tonsillitis.", ["jugulodigastric", "jugulodigastric node", "tonsillar node"])]),

("Palate",
 "Picture the roof of the mouth: a hard bony front part and a soft, moving back part that ends in the uvula. You ask the patient to say 'aah'.",
 [P("a", "Which bones form the hard palate?", ["Palatine processes of the two maxillae (front three-quarters)", "Horizontal plates of the two palatine bones (back quarter)"], 2, "The incisive foramen lies at the front in the midline; the greater palatine foramina lie at the back corners, near the third molars."),
  S("b", "Which muscle of the soft palate is NOT supplied by the vagus?", "Tensor veli palatini", "Tensor veli palatini is supplied by the mandibular nerve (V3). It also opens the auditory tube when you swallow or yawn. All other palate muscles are supplied by the vagus through the pharyngeal plexus.", ["tensor veli palatini", "tensor palati"]),
  S("c", "On saying 'aah', the uvula moves to the right. Which vagus nerve is damaged?", "Left vagus nerve", "The healthy right side lifts and pulls the uvula towards itself, so the uvula moves away from the damaged left side. Catch: compare the tongue, which points towards the damaged side.", ["left vagus", "left vagus nerve", "left cn x", "left x", "left"]),
  S("d", "Which artery runs forward on the hard palate after coming out of the greater palatine foramen?", "Greater palatine artery", "The greater palatine artery (from the maxillary artery) runs forward along the palate, then up through the incisive canal to the nasal septum. It must be protected when cutting palate flaps for cleft repair.", ["greater palatine artery", "greater palatine"])]),

("Floor of the mouth",
 "Imagine the floor of the mouth seen from below: a sheet of muscle slung between the two halves of the mandible, joining in a midline seam to the hyoid bone.",
 [S("a", "Name this sheet of muscle", "Mylohyoid", "The two mylohyoid muscles form the muscular floor of the mouth (oral diaphragm). They raise the floor and the hyoid when you swallow.", ["mylohyoid", "mylohyoid muscle"]),
  S("b", "Which nerve supplies it?", "Nerve to mylohyoid (from the inferior alveolar nerve, V3)", "The nerve to mylohyoid branches off the inferior alveolar nerve just before it enters the mandibular foramen. It also supplies the anterior belly of the digastric.", ["nerve to mylohyoid", "mylohyoid nerve", "inferior alveolar nerve", "v3", "mandibular nerve"]),
  S("c", "Which salivary gland wraps around the free back border of this muscle?", "Submandibular gland", "Its large superficial part lies below mylohyoid; its small deep part lies above it, in the floor of the mouth. Its duct runs forward from the deep part.", ["submandibular gland", "submandibular"]),
  S("d", "Which nerve loops under the duct of this gland, from lateral to medial, and is at risk when the gland is removed?", "Lingual nerve", "The lingual nerve first lies lateral to the submandibular (Wharton's) duct, then passes beneath it and comes up on its medial side. The hypoglossal nerve runs lower down on hyoglossus.", ["lingual nerve", "lingual"])]),

("Salivary stone",
 "A man complains of a painful swelling under his jaw that comes on every time he eats and goes away slowly afterwards.",
 [S("a", "Stones most often form in the duct of which salivary gland?", "Submandibular gland", "About 80% of salivary stones form in the submandibular gland or its duct.", ["submandibular gland", "submandibular", "submandibular duct", "wharton duct"]),
  P("b", "Give two reasons why", ["Its saliva is thicker (more mucus) and rich in calcium", "Its duct runs upwards against gravity", "Its duct is long"], 2, "The parotid's saliva is watery (serous), so stones there are less common."),
  S("c", "Where does this duct open into the mouth?", "Sublingual papilla, beside the frenulum of the tongue", "The submandibular (Wharton's) duct opens on the sublingual papilla, at the base of the frenulum. A stone can sometimes be felt there. Catch: the parotid (Stensen's) duct opens opposite the upper 2nd molar.", ["sublingual papilla", "sublingual caruncle", "beside frenulum", "floor of mouth beside frenulum", "sublingual papillae"])]),

("Anterior triangle of the neck",
 "Imagine the side of the neck split by sternocleidomastoid running from the mastoid process down to the sternum and clavicle. Look at the area in front of the muscle.",
 [P("a", "State the boundaries of this triangle", ["In front: the midline of the neck", "Behind: the anterior border of sternocleidomastoid", "Above: the lower border of the mandible"], 3, "Its apex is at the jugular notch of the sternum. The posterior triangle lies behind sternocleidomastoid."),
  P("b", "Name its four smaller triangles", ["Submental", "Submandibular (digastric)", "Carotid", "Muscular"], 4, "The digastric and the superior belly of omohyoid divide the anterior triangle into these four. The submental triangle is single and crosses the midline."),
  S("c", "In which of these do you feel the neck pulse used in adult basic life support?", "Carotid triangle", "The carotid triangle is bounded by sternocleidomastoid, the posterior belly of digastric and the superior belly of omohyoid. The common carotid divides here, at the upper border of the thyroid cartilage (C4).", ["carotid triangle", "carotid"])]),

("Carotid sheath",
 "Imagine opening the tube of fascia that runs down each side of the neck, beside the trachea and pharynx.",
 [P("a", "Name the three main structures inside it", ["Common carotid artery (internal carotid higher up)", "Internal jugular vein", "Vagus nerve"], 3, "The artery lies medially, the vein laterally, and the vagus behind, between them. The deep cervical nodes lie along the vein."),
  S("b", "Which nerve loop lies in or on the front of the sheath and supplies the strap muscles?", "Ansa cervicalis", "The ansa cervicalis (C1–C3) supplies the infrahyoid muscles, except thyrohyoid. Its upper root travels with the hypoglossal nerve.", ["ansa cervicalis", "ansa hypoglossi"]),
  S("c", "A dilation at the start of the internal carotid senses blood pressure. Which cranial nerve carries its signals?", "Glossopharyngeal nerve (CN IX)", "The carotid sinus is supplied by the carotid sinus branch of the glossopharyngeal nerve. Pressing on it (carotid sinus massage) slows the heart. Catch: the carotid body, which senses oxygen, lies at the bifurcation and is also supplied by IX.", ["glossopharyngeal nerve", "glossopharyngeal", "cn ix", "ix", "carotid sinus nerve"])]),

("Thyroid gland",
 "A woman has a smooth swelling in the front of her neck. When she swallows, the swelling moves up.",
 [P("a", "Explain why thyroid swellings move up when the patient swallows", ["The gland is enclosed in the pretracheal fascia", "This fascia is attached to the larynx (thyroid and cricoid cartilages), which rises during swallowing"], 2, "This helps tell a thyroid swelling from most other neck lumps."),
  S("b", "The isthmus of the gland lies in front of which tracheal rings?", "2nd to 4th", "The isthmus crosses the 2nd to 4th tracheal rings. It may have to be divided during a tracheostomy.", ["2nd to 4th", "2nd 3rd 4th", "second to fourth", "2-4", "2 to 4", "2nd-4th"]),
  S("c", "Another midline swelling moves up when the tongue is stuck out. What is it most likely?", "Thyroglossal cyst", "A thyroglossal cyst forms in a remnant of the thyroglossal duct, which joins the back of the tongue (foramen caecum) to the thyroid. Being tied to the tongue, it moves up when the tongue is stuck out.", ["thyroglossal cyst", "thyroglossal duct cyst"]),
  P("d", "Name the arteries of the thyroid and where each comes from", ["Superior thyroid artery: from the external carotid", "Inferior thyroid artery: from the thyrocervical trunk (subclavian)", "Thyroidea ima (sometimes): from the brachiocephalic trunk or arch"], 2, "Catch: the superior thyroid artery runs with the external laryngeal nerve, while the inferior thyroid artery is closely related to the recurrent laryngeal nerve. Both nerves are at risk in thyroid surgery.")]),

("Neck landmarks and levels",
 "Run your finger down the midline of the neck from the chin to the sternum, feeling the landmarks one by one.",
 [S("a", "At what vertebral level is the body of the hyoid bone?", "C3", "The hyoid lies at C3, in the angle between the floor of the mouth and the front of the neck.", ["c3", "third cervical vertebra", "3rd cervical vertebra"]),
  S("b", "At the level of the upper border of the thyroid cartilage (C4), which artery divides?", "Common carotid artery", "The common carotid divides into the internal and external carotids at the upper border of the thyroid cartilage (C4).", ["common carotid artery", "common carotid", "carotid"]),
  P("c", "Name three things that happen at the level of the cricoid cartilage (C6)", ["The larynx becomes the trachea", "The pharynx becomes the oesophagus", "The inferior thyroid artery enters the gland", "The middle cervical ganglion lies here", "The vertebral artery enters the foramen transversarium of C6", "Carotid tubercle of C6 (pressure point for the common carotid)"], 3, "C6 is one of the most useful levels in the neck."),
  S("d", "Name the hollow felt at the top of the sternum, between the two clavicles", "Jugular (suprasternal) notch", "The jugular notch lies at about the level of T2/T3. The trachea can be felt in the midline just above it; a shift to one side suggests something pushing or pulling the mediastinum.", ["jugular notch", "suprasternal notch", "sternal notch"])]),

("Strap (infrahyoid) muscles",
 "Picture the thin ribbon-like muscles lying in front of the thyroid gland and larynx, below the hyoid.",
 [P("a", "Name the four infrahyoid muscles", ["Sternohyoid", "Sternothyroid", "Thyrohyoid", "Omohyoid"], 4, "Sternohyoid and omohyoid lie superficially; sternothyroid and thyrohyoid lie deeper. Together they pull down the hyoid and larynx after swallowing."),
  S("b", "Which nerve loop supplies most of them?", "Ansa cervicalis (C1–C3)", "Ansa cervicalis supplies sternohyoid, sternothyroid and omohyoid. Catch: thyrohyoid is supplied by C1 fibres that travel with the hypoglossal nerve.", ["ansa cervicalis", "ansa hypoglossi", "c1 c3", "c1-c3"]),
  P("c", "A surgeon needs to cut these muscles to reach a large goitre. Explain why they are cut near their upper end", ["Their nerves enter them from below", "So cutting high spares the nerve supply"], 1, "This keeps the muscles working after the operation.")]),

("Digastric",
 "Imagine a muscle with two bellies joined by a round tendon. The tendon is held to the hyoid bone by a sling of fascia, and passes through a split in another small muscle.",
 [S("a", "Name this muscle", "Digastric", "The posterior belly arises from the mastoid notch of the temporal bone; the anterior belly attaches to the digastric fossa on the inside of the chin. It pulls the hyoid up or helps open the mouth.", ["digastric"]),
  P("b", "Which nerve supplies each belly?", ["Anterior belly: nerve to mylohyoid (V3)", "Posterior belly: facial nerve (VII)"], 2, "The two bellies come from different pharyngeal arches: the anterior from the 1st (trigeminal) and the posterior from the 2nd (facial)."),
  S("c", "Which muscle is split by its tendon?", "Stylohyoid", "Stylohyoid runs from the styloid process to the hyoid, and its lower end splits around the digastric tendon. It is also supplied by the facial nerve.", ["stylohyoid"])]),
]
