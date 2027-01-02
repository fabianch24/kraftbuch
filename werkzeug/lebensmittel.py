#!/usr/bin/env python3
"""Baut ki/lebensmittel.mjs: kleine Auswahl häufiger Lebensmittel aus dem Bundeslebensmittelschlüssel (ab 3.282).

Quelle: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, DOI 10.25826/Data20251217-134202-0,
Lizenz CC BY 4.0. Nur bei Änderungen an der Auswahl nötig:
  Zip von https://blsdb.de/download entpacken, dann  python3 werkzeug/lebensmittel.py <BLS_4_0_Daten_2025_DE.xlsx>

Je Zeile: BLS-Code | Namen (deutsch und englisch), getrennt mit „;“. Nur was hier steht, ersetzt die Zahlen der KI,
darum lieber wenige eindeutige Namen. Zubereitung gehört zum Namen („reis“ meint gekocht, „reis roh“ das Trockengewicht)."""
import json
import os
import sys

AUSWAHL = """
C352032 | reis; reis gekocht; weisser reis; basmatireis; basmati reis; jasminreis; langkornreis; rice; white rice; steamed rice; basmati rice; jasmine rice
C351032 | vollkornreis; naturreis; brauner reis; reis unpoliert; brown rice; wild rice
C352000 | reis roh; basmatireis roh; rice raw; rice dry
E401032 | nudeln; nudeln gekocht; pasta; pasta gekocht; spaghetti; spaghetti gekocht; penne; fusilli; tagliatelle; makkaroni; teigwaren; noodles
E500032 | vollkornnudeln; vollkornpasta; vollkornspaghetti; wholewheat pasta; whole wheat pasta
E401000 | nudeln roh; pasta roh; spaghetti roh; pasta dry; pasta raw
C559032 | reisnudeln; rice noodles
H030432 | glasnudeln; glass noodles
K110132 | kartoffeln; kartoffel; kartoffeln gekocht; salzkartoffeln; pellkartoffeln; potatoes; boiled potatoes
K110162 | kartoffeln gebacken; ofenkartoffeln; backkartoffel; kartoffelspalten; kartoffelecken; baked potatoes; roasted potatoes; potato wedges
X651043 | bratkartoffeln; fried potatoes; home fries
X654042 | pommes frites; pommes; french fries; fries
X634012 | kartoffelpueree; kartoffelbrei; stampfkartoffeln; mashed potatoes
X652912 | kroketten; kartoffelkroketten
X655022 | reibekuchen; kartoffelpuffer; rösti; hash browns
X1A2020 | kartoffelsalat; potato salad
K420132 | suesskartoffel; suesskartoffel gekocht; sweet potato
K420162 | suesskartoffel gebacken; baked sweet potato; roasted sweet potato
K270032 | gnocchi
X980112 | semmelknoedel; knoedel
X711412 | kaesespaetzle
C119132 | bulgur
C119232 | couscous
C118032 | quinoa
C526000 | polenta
C133000 | haferflocken; hafer flocken; oats; oatmeal dry; rolled oats
X9A2120 | porridge; haferbrei; oatmeal
C515400 | cornflakes
C514200 | knuspermuesli; granola
C538000 | muesli
B511000 | broetchen; weizenbroetchen; semmel; bread roll; roll
B401000 | vollkornbroetchen; whole grain roll
B311000 | weissbrot; weizenbrot; white bread
B271000 | mischbrot; roggenmischbrot; graubrot; brot; bread
B101000 | vollkornbrot; whole grain bread; wholemeal bread
B254000 | toast; toastbrot; toast bread
B781200 | baguette
B782100 | fladenbrot; pita; pitabrot; flatbread
B783012 | tortilla; weizentortilla; wrap fladen; flour tortilla
D771600 | croissant
B6A2000 | knaeckebrot; crispbread
C532700 | reiswaffeln; reiswaffel; rice cakes
V416132 | haehnchenbrust gekocht; poached chicken breast
V416172 | haehnchenbrust gegrillt; grilled chicken breast
Y562032 | haehnchenbrust; haehnchenbrust gebraten; haehnchenbrustfilet; haehnchen; haehnchenfleisch; huhn; chicken breast; chicken
Y569122 | haehnchenschenkel; haehnchenkeule; chicken thigh; chicken leg
V417172 | haehnchenfluegel; chicken wings
V486172 | putenbrust; putenbrust gebraten; putenbrust gegrillt; pute; turkey breast; turkey
W561000 | putenbrust aufschnitt; putenaufschnitt; turkey slices; deli turkey
U010182 | rinderhackfleisch; rinderhack; hackfleisch vom rind; rinderhackfleisch gebraten; ground beef; minced beef
U040132 | hackfleisch; hackfleisch gemischt; gemischtes hack; hack; minced meat
Y036122 | frikadelle; frikadellen; bulette; fleischpflanzerl; meatballs; meatball; beef patty
Y135432 | steak; rindersteak; rumpsteak; beef steak
Y114022 | rinderfilet; filetsteak; beef tenderloin
Y161212 | rinderbraten; roast beef
Y332212 | schweineschnitzel natur; schweinefleisch; pork
Y332132 | schnitzel; schnitzel paniert; schweineschnitzel; wiener schnitzel; breaded schnitzel
U611172 | schweinefilet; pork tenderloin
Y321222 | schweinekotelett; kotelett; pork chop
Y352212 | schweinebraten; pork roast
Y563112 | cordon bleu
W415072 | speck; bacon; fruehstuecksspeck
W424000 | schinken; kochschinken; gekochter schinken; ham
W140000 | salami
W221100 | bratwurst roh
Y021312 | bratwurst; sausage
W211200 | wiener; wiener wuerstchen; wuerstchen
Y026022 | leberkaese
W234000 | fleischwurst
V422072 | doenerfleisch; gyros
T410072 | lachs; lachs gebraten; lachs gegrillt; salmon; grilled salmon
T410100 | lachs roh; raw salmon
T121132 | thunfisch; tuna
T204132 | kabeljau; dorsch; cod
T207132 | seelachs; pollock
T420172 | forelle; trout
T507182 | pangasius; weisser fisch; white fish; fish; fisch
Y695112 | fischstaebchen; fish fingers; fish sticks
T753132 | garnelen; shrimps; shrimp; prawns
E111132 | ei; eier; ei gekocht; eier gekocht; gekochtes ei; hard boiled egg; boiled egg; egg; eggs
Y710142 | spiegelei; spiegeleier; fried egg
Y720143 | ruehrei; ruehreier; scrambled eggs
E113100 | eiklar; eiweiss vom ei; egg white
H861000 | tofu
C558000 | seitan
H730132 | linsen; lentils
G770432 | kichererbsen; chickpeas
H742132 | kidneybohnen; kidney beans
G750432 | sojabohnen
G750902 | edamame
G760132 | erbsen; peas; green peas
X5A8000 | gruene bohnen; green beans
H960000 | hummus
Y9A1050 | falafel
G312132 | brokkoli; broccoli
G311132 | blumenkohl; cauliflower
G620100 | karotte roh; moehre roh; raw carrot
G620132 | karotte; karotten; moehre; moehren; carrot; carrots
G582132 | zucchini gekocht
G582182 | zucchini; zucchini gebraten
G510182 | aubergine; eggplant
G543100 | paprika; paprika roh; bell pepper; pepper
G543082 | paprika gebraten; roasted pepper
G561100 | tomate; tomaten; cherrytomaten; cherry tomaten; kirschtomaten; tomato; tomatoes; cherry tomatoes
G520100 | gurke; salatgurke; cucumber
G105100 | salat; blattsalat; gruener salat; kopfsalat; lettuce; salad greens; mixed greens; green salad
G103100 | eisbergsalat; iceberg lettuce
G130100 | rucola; arugula
G211100 | spinat roh; baby spinat; raw spinach
G210132 | spinat; spinach
K701182 | champignons; pilze; mushrooms
G480100 | zwiebel; zwiebeln; rote zwiebel; onion; onions
X548163 | zwiebeln gebraten; roestzwiebeln weich; fried onions
G482100 | fruehlingszwiebeln; lauchzwiebeln; spring onions
G570902 | mais; sweetcorn; corn
G332132 | rosenkohl; brussels sprouts
G581032 | kuerbis; hokkaido; pumpkin
G450132 | spargel; asparagus
G613132 | rote bete; beetroot; beets
G331100 | kohlrabi
G342100 | weisskohl; kohl; cabbage
G341132 | rotkohl; blaukraut; red cabbage
G346132 | sauerkraut
G220100 | staudensellerie; sellerie; celery
G490100 | knoblauch; garlic
X238310 | krautsalat; coleslaw
F502100 | avocado
H510802 | oliven; olives
H520800 | schwarze oliven; black olives
F110100 | apfel; apple
F503100 | banane; banana
F603100 | orange; apfelsine
F301100 | erdbeeren; erdbeere; strawberries
F304100 | heidelbeeren; blaubeeren; blueberries
F302100 | himbeeren; raspberries
F310100 | weintrauben; trauben; grapes
F130100 | birne; pear
F514100 | kiwi
F516100 | mango
F501100 | ananas; pineapple
F535100 | wassermelone; watermelon
F533100 | honigmelone; melone; melon; cantaloupe; honeydew
F203100 | pfirsich; peach
F211100 | kirschen; cherries
F504400 | datteln; dates
F201400 | getrocknete aprikosen; dried apricots
Y843143 | apfelmus; applesauce
H120100 | walnuesse; walnuss; walnuts
H210100 | mandeln; mandel; almonds
H170100 | cashews; cashewkerne; cashew nuts
H130100 | haselnuesse; hazelnuts
H110600 | erdnuesse; peanuts
H110800 | erdnussmus; erdnussbutter; peanut butter
H250100 | pistazien; pistachios
H430100 | sonnenblumenkerne; sunflower seeds
H310100 | kuerbiskerne; pumpkin seeds
H320100 | pinienkerne; pine nuts
H410100 | leinsamen; flaxseed
H420100 | sesam; sesame seeds
H810000 | studentenfutter; trail mix
M141300 | joghurt; naturjoghurt; joghurt natur; yogurt; yoghurt; plain yogurt
M141200 | joghurt fettarm; low fat yogurt
M141500 | sahnejoghurt; griechischer joghurt; greek yogurt
M710100 | skyr
M713100 | magerquark; quark mager; low fat quark
M713500 | sahnequark
M711300 | koerniger frischkaese; huettenkaese; cottage cheese
M710800 | frischkaese; cream cheese
M402600 | gouda; kaese; kaesescheibe; cheese
M304600 | emmentaler
M306400 | parmesan; parmesan gerieben; hartkaese
M032100 | mozzarella
M012200 | feta; schafskaese; hirtenkaese
M602600 | camembert; brie
M173800 | sahne; schlagsahne; cream; whipped cream
M172700 | schmand; saure sahne; sauerrahm; sour cream
M172900 | creme fraiche
C660000 | haferdrink; hafermilch; oat milk
H841100 | sojadrink; sojamilch; soy milk
Q630000 | butter
Q400000 | margarine
Q120000 | olivenoel; oel; olive oil; oil; cooking oil
Q180000 | rapsoel; canola oil; vegetable oil
Q320000 | sonnenblumenoel
H154000 | kokosmilch; coconut milk
X341040 | mayonnaise; mayo
Q999000 | remoulade
R141100 | ketchup; tomatenketchup
R135000 | senf suess
R133000 | senf; mustard
R143000 | sojasosse; sojasauce; soy sauce
X372012 | pesto; gruenes pesto; pesto verde
X3A7010 | rotes pesto; pesto rosso
X371043 | hollandaise; sauce hollandaise
U990100 | bratensosse; dunkle sosse; gravy
X327143 | kaesesosse; cheese sauce
X389000 | guacamole
X344260 | aioli
X384143 | barbecuesosse; bbq sosse; barbecue sauce
X357613 | joghurtdressing; salatdressing; dressing; sahnedressing
X359712 | french dressing
X354040 | caesar dressing
R125000 | balsamico; balsamicoessig
S120000 | honig; honey
S132000 | marmelade; konfituere; jam
S145000 | nutella; nuss nougat creme; chocolate spread
S151100 | ahornsirup; maple syrup
S111000 | zucker; sugar
S539900 | schokolade; vollmilchschokolade; milk chocolate; chocolate
S560000 | zartbitterschokolade; dunkle schokolade; dark chocolate
D630400 | butterkekse; kekse; keks; cookies; biscuits
D422600 | ruehrkuchen; kuchen; cake
D4A3000 | kaesekuchen; cheesecake
D4A2000 | brownie
D741600 | donut; doughnut
K280100 | chips; kartoffelchips; potato chips; crisps
C546000 | tortillachips; nachos
S241000 | vanilleeis; eis; speiseeis; ice cream
X912033 | pizza margherita; pizza
X914133 | pizza salami; salamipizza; pepperoni pizza
X730033 | lasagne; lasagna
Y921062 | doener; doener kebab
Y911060 | hamburger; burger
Y911160 | cheeseburger
Y943032 | currywurst
F603600 | orangensaft; orange juice
F110600 | apfelsaft; apple juice
N330000 | cola
N410100 | kaffee; coffee
N414000 | cappuccino
N418000 | latte macchiato
"""


def main(xlsx):
    import openpyxl
    blatt = openpyxl.load_workbook(xlsx, read_only=True).worksheets[0]
    reihen = blatt.iter_rows(values_only=True)
    kopf = next(reihen)
    spalte = {k: next(i for i, t in enumerate(kopf) if t and str(t).startswith(k + " ")) for k in ("ENERCC", "PROT625", "FAT", "CHO")}
    bls = {r[0]: r for r in reihen if r[0]}
    zahl = lambda x: round(float(x), 1) if isinstance(x, (int, float)) else 0
    essen, namen, fehlt = [], set(), []
    for zeile in AUSWAHL.strip().split("\n"):
        code, rest = [t.strip() for t in zeile.split("|")]
        if code not in bls:
            fehlt.append(code)
            continue
        r = bls[code]
        worte = [n.strip() for n in rest.split(";") if n.strip()]
        doppelt = namen.intersection(worte)
        assert not doppelt, f"doppelt: {doppelt}"
        namen.update(worte)
        essen.append([code, str(r[1]), zahl(r[spalte["ENERCC"]]), zahl(r[spalte["PROT625"]]), zahl(r[spalte["CHO"]]), zahl(r[spalte["FAT"]]), ";".join(worte)])
    assert not fehlt, f"Code fehlt im BLS: {fehlt}"
    ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ki", "lebensmittel.mjs")
    with open(ziel, "w", encoding="utf-8") as f:
        f.write("// Gebaut von werkzeug/lebensmittel.py, nicht von Hand ändern.\n")
        f.write("// Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, DOI 10.25826/Data20251217-134202-0, CC BY 4.0. Auswahl, Werte gerundet.\n")
        f.write("// Je Eintrag: BLS-Code, Bezeichnung, kcal, Eiweiß, Kohlenhydrate, Fett je 100 g, Suchnamen.\n")
        f.write("export const LEBENSMITTEL = [\n" + "".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) + ",\n" for e in essen) + "];\n")
    for e in essen:
        print(e[0], e[2], e[3], e[4], e[5], e[1], "<=", e[6].split(";")[0])
    print(len(essen), "Lebensmittel,", len(namen), "Namen")


if __name__ == "__main__":
    main(sys.argv[1])
