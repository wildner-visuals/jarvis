'use strict';
/* Rezeptideen je Standardgerät (je 100). Ein Tipp auf eine Idee legt ein neues Rezept mit diesem Titel und Gerät an. */

const IDEEN = {
  'g-airfryer': [
    'Knusprige Kartoffelspalten mit Paprika', 'Hähnchenflügel süß-scharf', 'Gefüllte Champignons mit Frischkäse', 'Falafel aus Kichererbsen', 'Zucchini-Sticks mit Parmesan', 'Blumenkohl-Bites mit Curry', 'Hähnchenbrust mit Kräuterkruste', 'Rote-Bete-Chips', 'Süßkartoffel-Pommes', 'Gebackener Feta mit Tomaten',
    'Lachsfilet mit Zitrone', 'Gemüsespieße mit Halloumi', 'Schweineschnitzel knusprig', 'Frühlingsrollen mit Gemüse', 'Apfelchips mit Zimt', 'Bananen-Chips', 'Kichererbsen geröstet mit Paprika', 'Chicken Nuggets selbstgemacht', 'Mini-Pizzen auf Fladenbrot', 'Tofu-Würfel mariniert',
    'Panierte Zucchini-Taler', 'Pute-Burger-Patties', 'Kartoffelecken mit Rosmarin', 'Pilz-Kroketten', 'Fischstäbchen aus Seelachs', 'Käse-Lauch-Muffins', 'Quiche im Mini-Format', 'Gefüllte Paprika-Hälften', 'Hummus-Croutons', 'Rindfleisch-Frikadellen',
    'Ofen-Gemüse mit Feta', 'Hähnchenspieße Satay', 'Brezel-Sticks', 'Mini-Calzones mit Schinken', 'Pommes frites klassisch', 'Cordon bleu Mini', 'Kartoffel-Rösti', 'Pfirsich-Crumble-Becher', 'Eierkuchen-Röllchen', 'Overnight-Oats gebacken',
    'Lammkoteletts mit Thymian', 'Entenbrust mit Orange', 'Schweinefilet im Speckmantel', 'Hähnchen Tikka', 'Gemüse-Nuggets', 'Haferflocken-Riegel', 'Granola knusprig', 'Dattel-Nuss-Bällchen', 'Mini-Zimtschnecken', 'Croissants aufbacken',
    'Aubergine mit Joghurt', 'Zwiebelringe knusprig', 'Kürbisspalten mit Salbei', 'Maiskolben gewürzt', 'Wurzelgemüse-Pommes', 'Bratwürstchen knackig', 'Mozzarella-Sticks', 'Tortilla-Chips selbstgemacht', 'Wraps mit Hähnchen', 'Gefüllte Croissant-Taschen',
    'Krabben-Taschen', 'Spinat-Feta-Taschen', 'Ofenkartoffel mit Quark', 'Gefüllte Tomaten mit Reis', 'Hähnchenkeulen mit BBQ-Soße', 'Garnelen mit Knoblauch', 'Auberginen-Chips', 'Parmesan-Gnocchi', 'Kartoffelpuffer', 'Linsen-Bratlinge',
    'Fenchel mit Honig', 'Karotten-Sticks glasiert', 'Hähnchenschenkel mit Zitrone', 'Quesadillas', 'Reisbällchen Arancini', 'Sesam-Tofu', 'Ananas-Spieße', 'Erdnuss-Nuggets', 'Teigtaschen Dim Sum', 'Teriyaki-Hähnchen',
    'Pastinaken-Pommes', 'Radieschen gebraten', 'Kohlrabi-Sticks', 'Blumenkohl-Steaks', 'Brokkoli-Tots', 'Kartoffelrösti mit Lachs', 'Schoko-Muffins', 'Apfel-Zimt-Muffins', 'Bananenbrot klein', 'Pancake-Muffins',
    'Vegane Bratlinge', 'Wurst-Käse-Stangen', 'Schinken-Käse-Röllchen', 'Gebackene Birne mit Nüssen', 'Fleischbällchen', 'Hähnchen-Kebab', 'Pizzabrötchen', 'Veggie-Burger', 'Pitabrot aufbacken', 'Ziegenkäse im Kräutermantel'
  ],
  'g-pfanne': [
    'Rührei mit Kräutern', 'Spiegelei auf Spinat', 'Pancakes klassisch', 'Kaiserschmarrn', 'Bratkartoffeln mit Speck', 'Champignon-Pfanne', 'Hähnchen-Geschnetzeltes', 'Pfannkuchen mit Apfel', 'Shakshuka', 'Gemüse-Omelette',
    'Pfannen-Pizza', 'Lachs mit Kruste', 'Steak mit Pfeffersoße', 'Gebratener Reis', 'Pad Thai', 'Chili sin Carne', 'Gyros-Pfanne', 'Pfannen-Gnocchi', 'Kürbis-Risotto', 'Frittata',
    'Pilzrahmschnitzel', 'Paprika-Hähnchen', 'Garnelen-Pfanne mit Knoblauch', 'Zucchini-Puffer', 'Kartoffel-Frittata', 'Käsespätzle', 'Spätzle-Pfanne mit Speck', 'Eierbrot', 'Crêpes', 'Quesadilla',
    'Tortilla Espagnola', 'Gemüse-Curry', 'Kichererbsen-Spinat', 'Tofu-Pfanne', 'Hackfleisch-Bolognese', 'Lasagne-Pfanne', 'Maultaschen-Pfanne', 'Schupfnudeln', 'Kohlpfanne mit Wurst', 'Currywurst',
    'Schnitzel Wiener Art', 'Zwiebelrostbraten', 'Bauernfrühstück', 'Kartoffel-Gurken-Pfanne', 'Asia-Nudeln', 'Ramen-Pfanne', 'Gemüse-Teriyaki', 'Bratnudeln', 'Dal aus roten Linsen', 'Frikadellen',
    'Rösti mit Ei', 'Ratatouille', 'Auberginen-Parmigiana', 'Zucchini-Feta-Pfanne', 'Hähnchenkeulen', 'Schweinemedaillons', 'Entrecôte', 'Lammfilet', 'Forelle Müllerin', 'Krabbenspieße',
    'Pfannen-Pilaw', 'Bulgur mit Gemüse', 'Kartoffelgulasch', 'Pfannen-Gulasch', 'Ei in der Avocado', 'Tomatenbrot', 'Feta-Spinat-Omelette', 'Bratwurst mit Zwiebeln', 'Pfannen-Burger', 'Halloumi-Burger',
    'Lachs Teriyaki', 'Thunfisch-Steak', 'Dorade', 'Wildlachs', 'Pfannen-Ravioli', 'Tortellini mit Pesto', 'Pilzrisotto', 'Hähnchen Piccata', 'Saltimbocca', 'Kalbsschnitzel',
    'Kürbis-Gemüse-Pfanne', 'Quark-Pfannkuchen', 'Griechische Pfannkuchen', 'Crêpes Suzette', 'Apfelpfannkuchen', 'Bananen-Pancakes', 'Heidelbeer-Pfannkuchen', 'Zimt-Pfannkuchen', 'Eierpfannkuchen mit Speck', 'Kartoffel-Lauch-Pfanne',
    'Hackbällchen mit Soße', 'Sojagemüse mit Ei', 'Bami Goreng', 'Nasi Goreng', 'Fischfrikadellen', 'Gemüse-Bratlinge', 'Champignon-Rührei', 'Schinkenpfanne', 'Wirsing-Pfanne', 'Tomaten-Mozzarella-Pfanne'
  ],
  'g-topf': [
    'Gulaschsuppe', 'Kartoffelsuppe', 'Linsensuppe', 'Kürbissuppe', 'Tomatensuppe', 'Hühnersuppe', 'Nudelsuppe', 'Erbsensuppe', 'Bolognese', 'Chili con Carne',
    'Pilzragout', 'Risotto', 'Reis mit Gemüse', 'Couscous', 'Haferbrei', 'Porridge mit Obst', 'Milchreis', 'Grießbrei', 'Tomatensoße für Pasta', 'Spaghetti Aglio e Olio',
    'Ratatouille', 'Gemüseeintopf', 'Kartoffelgratin', 'Erbsen mit Möhren', 'Rotkohl', 'Sauerkraut mit Speck', 'Bohneneintopf', 'Kichererbsencurry', 'Dal', 'Gemüsebrühe selbstgemacht',
    'Hühnerbrühe', 'Fischsuppe', 'Muschelsuppe', 'Miso-Suppe', 'Pho', 'Tom Kha Gai', 'Laksa', 'Grünes Thai-Curry', 'Rotes Curry', 'Massaman-Curry',
    'Schweinebraten im Topf', 'Rinderschmorbraten', 'Coq au Vin', 'Ossobuco', 'Eisbein', 'Hähnchen in Sahnesoße', 'Rindergulasch', 'Lammeintopf', 'Gefüllte Kohlrouladen', 'Königsberger Klopse',
    'Hackfleischsoße', 'Pasta mit Tomatensoße', 'Ravioli kochen', 'Gnocchi mit Salbeibutter', 'Makkaroni mit Käse', 'Mac and Cheese', 'Penne arrabbiata', 'Nudeln mit Lachs', 'Schmelzkäse-Nudeln', 'Rote-Linsen-Suppe',
    'Weiße Bohnensuppe', 'Minestrone', 'Ribollita', 'Fenchelsuppe', 'Karottensuppe mit Ingwer', 'Blumenkohlsuppe', 'Brokkolisuppe', 'Spargelsuppe', 'Zucchinisuppe', 'Gemüse-Curry in Sahne',
    'Warmer Kartoffelsalat', 'Pellkartoffeln', 'Kartoffelbrei', 'Eier kochen', 'Hirsebrei', 'Dinkel-Porridge', 'Bratwurst im Sud', 'Wiener Würstchen', 'Ochsenschwanzragout', 'Hühnerfrikassee',
    'Eiersalat', 'Apfelkompott', 'Rhabarberkompott', 'Beerenkompott', 'Marmelade einkochen', 'Apfelmus', 'Pflaumenmus', 'Gewürzgelee', 'Kirschkompott', 'Glühwein-Sud',
    'Kakao heiß', 'Schokoladenpudding', 'Vanillepudding', 'Reispudding', 'Gemüsereis', 'Ingwertee-Sud', 'Kräuterbrühe', 'Kürbis-Ingwer-Kompott', 'Birnen in Rotwein', 'Quittengelee'
  ],
  'g-backofen': [
    'Lasagne', 'Kartoffelgratin', 'Hähnchen ganz', 'Schweinebraten', 'Ofengemüse', 'Pizza selbstgemacht', 'Focaccia', 'Brot', 'Brötchen', 'Baguette',
    'Quiche Lorraine', 'Flammkuchen', 'Apfelkuchen', 'Käsekuchen', 'Rhabarberkuchen', 'Blechkuchen Zitrone', 'Schokoladenkuchen', 'Marmorkuchen', 'Rührkuchen', 'Biskuitrolle',
    'Cheesecake', 'Brownies', 'Muffins', 'Cookies', 'Scones', 'Zimtschnecken', 'Hefezopf', 'Stollen', 'Strudel', 'Apfelstrudel',
    'Lachs aus dem Ofen', 'Dorade mit Kräutern', 'Forelle überbacken', 'Gemüselasagne', 'Moussaka', "Shepherd's Pie", 'Kartoffel-Hack-Auflauf', 'Tortilla-Auflauf', 'Enchiladas', 'Nachos überbacken',
    'Hähnchenschenkel knusprig', 'Entenbrust', 'Gans', 'Kassler', 'Rinderbraten', 'Spanferkel', 'Pulled Pork', 'Spareribs', 'Fleischpastete', 'Beef Wellington',
    'Ofenkartoffeln', 'Süßkartoffel gefüllt', 'Gratin Dauphinois', 'Kürbis-Ofenkartoffel', 'Ofen-Pommes', 'Ofen-Rösti', 'Gefüllte Paprika', 'Gefüllte Zucchini', 'Auberginen-Auflauf', 'Ratatouille-Auflauf',
    'Pfirsich-Crumble', 'Apfel-Crumble', 'Beeren-Crumble', 'Tarte Tatin', 'Gebackene Bananen', 'Reispudding aus dem Ofen', 'Soufflé', 'Crème brûlée', 'Mohnkuchen', 'Nusskuchen',
    'Pavlova', 'Baisers', 'Eclairs', 'Profiteroles', 'Windbeutel', 'Brioche', 'Pizzabrötchen', 'Laugenbrezeln', 'Käsestangen', 'Dinkel-Vollkornbrot',
    'Sauerteigbrot', 'Dinkelbrötchen', 'Kürbiskernbrot', 'Knäckebrot', 'Zwiebelkuchen', 'Lauchkuchen', 'Kartoffelkuchen', 'Gemüsekuchen', 'Spinatkuchen', 'Käse-Lauch-Tarte',
    'Makkaroni-Auflauf', 'Hähnchen-Reis-Auflauf', 'Brokkoli-Käse-Auflauf', 'Blumenkohl-Gratin', 'Spargel mit Schinken', 'Gemüse-Frittata', 'Ofen-Frikadellen', 'Sheet-Pan-Dinner', 'Lachs vom Blech', 'Hähnchen-Gemüse-Blech'
  ],
  'g-milch': [
    'Hafermilch', 'Mandelmilch', 'Sojamilch', 'Kokosmilch selbstgemacht', 'Reismilch', 'Haselnussmilch', 'Cashewmilch', 'Dinkelmilch', 'Erbsenmilch', 'Hanfmilch',
    'Schokomilch', 'Erdbeermilch', 'Bananenmilch', 'Vanillemilch', 'Zimtmilch', 'Chai-Latte', 'Matcha-Latte', 'Kurkuma-Latte', 'Kakao heiß', 'Heiße Schokolade',
    'Cappuccino', 'Latte macchiato', 'Flat White', 'Milchschaum-Kaffee', 'Karamell-Latte', 'Pistazien-Latte', 'Haselnuss-Latte', 'Mokka mit Milch', 'Eiskaffee', 'Frappé',
    'Joghurt selbstgemacht', 'Quark', 'Frischkäse', 'Ricotta', 'Skyr', 'Butter', 'Schmand', 'Crème fraîche', 'Kefir', 'Buttermilch',
    'Vanillepudding', 'Milchreis', 'Grießbrei', 'Hirsebrei', 'Schokopudding', 'Erdbeerpudding', 'Milchsuppe', 'Béchamelsoße', 'Käsesoße', 'Vanillesoße',
    'Panna cotta', 'Mousse au Chocolat', 'Crème caramel', 'Eis selbstgemacht', 'Sorbet', 'Milcheis', 'Joghurteis', 'Beeren-Smoothie', 'Bananen-Smoothie', 'Grüner Smoothie',
    'Protein-Shake', 'Milkshake', 'Eiweiß-Drink', 'Erdnuss-Shake', 'Mango-Lassi', 'Rosen-Lassi', 'Horchata', 'Chai Masala', 'Goldene Milch', 'Ingwermilch',
    'Zimt-Honig-Milch', 'Heiße Milch mit Honig', 'Kakao mit Gewürz', 'Pfefferminz-Milch', 'Lavendelmilch', 'Rosenmilch', 'Kürbis-Latte', 'Herbst-Latte', 'Apfel-Zimt-Drink', 'Orangenmilch',
    'Kokos-Latte', 'Ananas-Shake', 'Kiwi-Smoothie', 'Himbeermilch', 'Pfirsichmilch', 'Schoko-Minz', 'Espresso-Shake', 'Tiramisu-Drink', 'Erdnuss-Latte', 'Honig-Hafermilch',
    'Ahornsirup-Milch', 'Dattel-Milch', 'Feigen-Drink', 'Kakao-Kokos', 'Schoko-Hafer', 'Mandel-Kaffee', 'Eis-Latte', 'Kalter Chai', 'Maismilch', 'Sesammilch'
  ],
  'g-duerr': [
    'Apfelringe', 'Birnenspalten', 'Bananenchips', 'Erdbeeren getrocknet', 'Himbeeren getrocknet', 'Heidelbeeren getrocknet', 'Mangostreifen', 'Ananasringe', 'Kiwischeiben', 'Pfirsichstücke',
    'Aprikosen', 'Zwetschgen', 'Kirschen', 'Weintrauben (Rosinen)', 'Feigen', 'Datteln', 'Orangenscheiben', 'Zitronenscheiben', 'Limettenscheiben', 'Melonenchips',
    'Tomaten getrocknet', 'Tomatenpulver', 'Paprikastreifen', 'Chiliflocken', 'Zucchinichips', 'Karottenchips', 'Rote-Bete-Chips', 'Pastinakenchips', 'Kohlrabichips', 'Pilze getrocknet',
    'Champignonscheiben', 'Steinpilze', 'Petersilie', 'Basilikum', 'Thymian', 'Rosmarin', 'Minze', 'Dill', 'Oregano', 'Lorbeerblätter',
    'Knoblauchscheiben', 'Zwiebelringe', 'Ingwerscheiben', 'Gemüsepulver', 'Gemüsebrühe-Pulver', 'Kürbischips', 'Maronen', 'Selleriechips', 'Spinatchips', 'Grünkohlchips',
    'Kale-Chips', 'Rhabarberstreifen', 'Apfel-Zimt-Chips', 'Rindfleisch-Jerky', 'Hähnchen-Jerky', 'Puten-Jerky', 'Schweine-Jerky', 'Fisch-Jerky', 'Lachs-Jerky', 'Gemüse-Jerky',
    'Tofu-Jerky', 'Wildfleisch-Jerky', 'Erdbeer-Fruchtleder', 'Apfel-Fruchtleder', 'Mango-Fruchtleder', 'Himbeer-Fruchtleder', 'Müsliriegel getrocknet', 'Granola-Früchte', 'Nüsse anrösten', 'Haferflocken getrocknet',
    'Brot-Croutons', 'Pizza-Chips', 'Kartoffelchips', 'Süßkartoffelchips', 'Apfel-Gewürz-Mix', 'Kräuterquark-Pulver', 'Eierschalen-Pulver', 'Hafer-Kekse', 'Kakaonibs', 'Kokosflocken',
    'Kokoschips', 'Ananas-Kokos-Chips', 'Bananen-Schoko', 'Apfelpulver', 'Johannisbeeren', 'Brombeeren', 'Stachelbeeren', 'Holunderbeeren', 'Cranberries', 'Heidelbeer-Leder',
    'Sauerkirsch-Leder', 'Kürbiskerne', 'Sonnenblumenkerne', 'Wurzelpetersilie', 'Frühlingszwiebeln', 'Maischips', 'Gurkenscheiben', 'Kräuterpulver', 'Chili-Mango-Mix', 'Früchte-Müsli-Mix'
  ],
  'g-mixer': [
    'Smoothie Erdbeer-Banane', 'Grüner Smoothie', 'Mango-Lassi', 'Tomatensoße', 'Pesto Basilikum', 'Pesto Rucola', 'Hummus', 'Guacamole', 'Salsa', 'Tomatensuppe pürieren',
    'Kartoffelsuppe pürieren', 'Kürbiscremesuppe', 'Karottensuppe', 'Erbsensuppe pürieren', 'Brokkolicreme', 'Spinatsoße', 'Frischkäse-Dip', 'Kräuter-Dip', 'Kokos-Shake', 'Protein-Shake',
    'Eiweiß-Pancakes', 'Pancake-Teig', 'Waffelteig', 'Mandelmehl', 'Haferflocken-Mehl', 'Nussbutter', 'Mandelmus', 'Erdnussbutter', 'Schoko-Haselnuss-Creme', 'Tahin',
    'Aioli', 'Mayonnaise', 'Ketchup selbstgemacht', 'BBQ-Soße', 'Vinaigrette', 'Joghurt-Dressing', 'Caesar-Dressing', 'Currypaste', 'Thai-Currypaste', 'Chimichurri',
    'Rote-Bete-Hummus', 'Edamame-Dip', 'Linsen-Dip', 'Bohnen-Dip', 'Avocadocreme', 'Erbsen-Minz-Dip', 'Kürbiskernpesto', 'Walnusspesto', 'Spinatpesto', 'Gemüse-Smoothie',
    'Mango-Kokos-Smoothie', 'Ananas-Smoothie', 'Beeren-Smoothie', 'Himbeer-Joghurt', 'Pfirsich-Smoothie', 'Kiwi-Smoothie', 'Orangen-Karotten-Saft', 'Gurken-Minz-Drink', 'Ingwer-Shot', 'Apfelsaft',
    'Möhrensaft', 'Rote-Bete-Saft', 'Gemüsesaft', 'Warme Gemüsesuppe', 'Maissuppe', 'Eis-Mix', 'Schoko-Bananen-Eis', 'Frozen Yogurt', 'Beeren-Sorbet', 'Crushed-Ice-Drink',
    'Babybrei', 'Apfelmus', 'Kürbispüree', 'Kartoffelpüree', 'Blumenkohlpüree', 'Pastinakenpüree', 'Erbsenpüree', 'Mandelcreme', 'Cremige Soße', 'Bananenbrei',
    'Reispudding gemixt', 'Eiercreme', 'Crêpes-Teig', 'Pizzateig', 'Brotteig', 'Nudelteig', 'Gnocchi-Teig', 'Mürbeteig', 'Biskuitteig', 'Muffinteig',
    'Schoko-Mousse', 'Avocado-Schoko-Mousse', 'Kakao-Shake', 'Chai-Shake', 'Matcha-Smoothie', 'Kaffee-Shake', 'Eiskaffee gemixt', 'Erbsen-Dip', 'Cocktail-Mix', 'Kräutereis'
  ]
};
