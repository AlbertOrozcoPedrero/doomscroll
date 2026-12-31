/**
 * What each girl says on her posts: one caption per picture, matching it (index i = picture <girl>-<i+1>,
 * assets/posts/<category>/). Written from the scenes in scripts/post-art.ts and scripts/post-art-prompt.md.
 * A new girl's pictures need their captions here too (scripts/post-art-prompt.md checklist).
 */
export const GIRL_CAPTIONS: Record<string, string[]> = {
  // fitness
  freya: [
    // 1 gym mirror selfie, wink
    'mirror check before leg day. hi, you 😉',
    // 2 squat rack, smirking
    'squat rack is mine for the next hour, sorry not sorry',
    // 3 deadlift PR, fists raised
    'NEW DEADLIFT PR. somebody tell the bar who\'s boss',
    // 4 protein shake, sideways look
    'post-workout shake hits different when you earned it',
    // 5 bench between sets, towel
    'resting between sets. don\'t ask if i\'m done, i\'m not',
    // 6 kettlebell swing, neon gym
    'empty gym, green lights, kettlebell. perfect night',
    // 7 cable machine, laughing friend
    'gym bestie made this face mid-set and i lost it',
    // 8 battle ropes, fierce focus
    'battle ropes: 1, my arms: 0 #nopainnogain',
    // 9 locker-room hoodie selfie
    'hoodie on, legs gone, still cute ✌️',
    // 10 plyo box jump
    'box jumps are just flying with extra steps',
    // 11 meal prep, tasting from spoon
    'meal prep sunday. yes i taste-test everything',
    // 12 bicep flex progress pic
    'progress pic. the bicep grew. so did the ego',
    // 13 golden hour window, blowing a kiss
    'golden hour at the gym window. this kiss is for you',
    // 14 barbell detail, tightening her lifting belt
    'belt on, chalk up. the bar doesn\'t stand a chance',
    // 15 straddle stretch from above, wink
    'stretching is self-care. being this sore is not',
    // 16 rain run at night, neon
    'midnight rain run. the city\'s all mine',
    // 17 POV: showing her PR video
    'watch it again. i\'ll wait 📱',
    // 18 pull-up in an outdoor park at sunrise
    'outdoor gym at sunrise. the pull-up bar missed me',
    // 19 boxing pads, coach flinches
    'coach said hit harder. coach regrets it 🥊',
    // 20 last-rep close-up, biting her lip
    'last rep face. don\'t look. ok, look',
    // 21 stadium stair sprints at dawn
    'stairs: 0. me: 1. again tomorrow',
    // 22 mirror form check, wink
    'checking my form. you were checking something else',
    // 23 arm-wrestling a bodybuilder
    'he said "go easy on me." i did not',
    // 24 flat on the mat after a workout
    'dead. tell my shaker i loved it',
    // 25 kettlebell swing up close, smirk, neon gym
    'empty gym, green lights, kettlebell. perfect night',
    // 26 pull-up seen from above the bar, park at sunrise
    'outdoor gym at sunrise. the pull-up bar missed me',
    // 27 mirror form check, wink, one-arm row
    'checking my form. you were checking something else',
    // 28 arm-wrestling a bodybuilder
    'he said "go easy on me." i did not',
    // 29 pushing a tractor tyre, gritted teeth
    'the tyre said no. i said flip',
    // 30 cheat-day burger on the gym bench, caught
    'it\'s called bulking. look it up',
  ],
  kaede: [
    // 1 basketball dunk attempt
    'i WILL dunk one day. today was not that day. rematch',
    // 2 beach volleyball spike
    'sand in my shoes, ball in their face. game point 🏐',
    // 3 tennis serve toss
    'ace incoming. hope you brought a second racket',
    // 4 free kick in a stadium
    'five defenders in the wall. cute. i\'m going top corner',
    // 5 badminton serve, wink
    'badminton is NOT a backyard sport. fight me',
    // 6 softball swing, ball leaving bat
    'that ball is still flying somewhere. home run baby',
    // 7 dodgeball chaos
    'dodged it. my teammate did not. no regrets',
    // 8 sprint start blocks from above
    'on your marks... you\'re already losing',
    // 9 team huddle pep talk
    'HANDS IN! we don\'t lose today, got it?!',
    // 10 arguing with the referee, rain
    'yellow card?? ref needs glasses. i was RIGHT',
    // 11 ice bath, furious
    'ice bath after we lost. i\'m not cold, i\'m angry',
    // 12 trophy lift selfie
    'CHAMPIONS!!! told you all season 🏆',
    // 13 locker-room mirror, 1v1 challenge
    'you. me. one on one. loser buys dinner',
    // 14 hockey puck detail, slapshot
    'puck goes in, i go crazy. simple',
    // 15 night sprints alone in the stadium
    'everyone went home. i\'m still here. that\'s why i win',
    // 16 face-paint selfie on the team bus
    'away game bus. we are LOUD. sorry driver 🚌',
    // 17 volleyball dig dive
    'that ball did NOT touch the floor. check the replay',
    // 18 pitcher wind-up at dusk
    'fastball. you blinked, you missed it',
    // 19 POV: tossing you the basketball
    'your ball. loser buys dinner 🏀',
    // 20 muddy rugby grin in the rain
    'we won. i\'m keeping the mud as a trophy',
    // 21 spinning the ball at the free-throw line
    'free throw. nothing but net. obviously',
    // 22 cooler shower after a win
    'WE WON. also i am sticky',
    // 23 sprint blocks under floodlights
    'set. go. don\'t blink',
    // 24 ping-pong stare-down
    '21-0 is a normal score. ask anyone',
    // 25 beach volleyball spike from the other side of the net, the ball coming at you
    'sand in my shoes, ball in their face. game point 🏐',
    // 26 night match point, bouncing the ball before her serve
    'ace incoming. hope you brought a second racket',
    // 27 volleyball dig dive
    'that ball did NOT touch the floor. check the replay',
    // 28 pitcher wind-up at dusk
    'fastball. you blinked, you missed it',
    // 29 cooler shower after a win
    'WE WON. also i am sticky',
    // 30 beach volleyball smash over a high net, from below, the ball coming at you
    'sand in my shoes, ball in their face. game point 🏐',
    // 31 pitcher mid-stride at dusk, arm cocked back
    'fastball. you blinked, you missed it',
    // 32 close-up under the drinks cooler after a win, teammates laughing
    'WE WON. also i am sticky',
    // 33 blowing a green bubblegum bubble on the dugout rail, ball in hand
    'bottom of the ninth. not even nervous',
    // 34 a bigger cooler shower after a win, gasping at the cold
    'WE WON. also i am sticky',
    // 35 sprint blocks under floodlights, her face in the centre
    'set. go. don\'t blink',
    // 36 the first stride out of the blocks, eyes on her lane
    'set. go. don\'t blink',
    // 37 water polo shot, shouting out of the water
    'can\'t stand here? good. neither can you',
    // 38 bowling strike, fists clenched, roaring
    'STRIKE. i didn\'t even look. ok i looked',
  ],
  nia: [
    // 1 surfing a curling wave
    'trust me, this wave was smaller from the beach',
    // 2 trail running down a ridge
    'shortcut down the mountain. it\'s fine. probably',
    // 3 muddy mountain bike jump
    'mud in my teeth, zero regrets #sendit',
    // 4 kayak through rapids
    'the rapids said class 2. the rapids lied',
    // 5 skate bowl almost wipeout
    'my friend screamed before i did. that\'s love',
    // 6 floating in a mountain lake
    'freezing lake, best decision of the week',
    // 7 huge backpack, fork in the trail
    'left or right? trust me, i know the way',
    // 8 marathon in dinosaur costume
    'running a marathon as a dino. thanks for the water 🦖',
    // 9 cliff jump into a cove
    'counted to three. jumped on two',
    // 10 campfire, marshmallow on fire
    'marshmallow is now charcoal. still eating it',
    // 11 via ferrata selfie
    'clipped in, hanging out, don\'t tell my mom',
    // 12 snowboard spraying powder
    'powder day! sorry about your face, camera',
    // 13 collapsed after race, medal
    'finished. can\'t feel my legs. worth it',
    // 14 paraglider launch at golden hour
    'trust me, the wind knows what it\'s doing 🪂',
    // 15 rock waterslide into a canyon pool
    'nature built a waterslide. i HAD to',
    // 16 paddleboard on a clear lake from above
    'water so clear i can see all my bad decisions',
    // 17 map upside down, friend facepalms
    'we\'re not lost. we\'re exploring. (we\'re lost)',
    // 18 mud-run finish selfie
    'mud run done. mud everywhere. 10/10 would drown again',
    // 19 rappelling down a jungle waterfall
    'rappelling down a waterfall. totally normal tuesday',
    // 20 ridge run in silhouette, headlamp
    'ultra run, km 60. legs gone, vibes immaculate',
    // 21 sandboarding on a dune
    'trust me, it\'s like snowboarding but hotter',
    // 22 splashing you from her kayak
    'you\'re wet anyway. relax',
    // 23 night trail run with fireflies
    'lost the trail. found fireflies',
    // 24 rope bridge over a jungle gorge
    'trust me, it\'s totally safe. mostly',
    // 25 surfing a curling wave, tongue out, focused
    'trust me, this wave was smaller from the beach',
    // 26 trail running down a ridge, out of breath
    'shortcut down the mountain. it\'s fine. probably',
    // 27 muddy mountain bike jump, gritting her teeth
    'mud in my teeth, zero regrets #sendit',
    // 28 kayak through rapids, uh-oh face
    'the rapids said class 2. the rapids lied',
    // 29 skate bowl almost wipeout, oops face
    'my friend screamed before i did. that\'s love',
    // 30 floating in a mountain lake, eyes closed, at peace
    'freezing lake, best decision of the week',
    // 31 huge backpack, fork in the trail, trust-me smirk
    'left or right? trust me, i know the way',
    // 32 marathon in dinosaur costume, exhausted, begging for water
    'running a marathon as a dino. thanks for the water 🦖',
    // 33 campfire, marshmallow on fire, dreamy
    'marshmallow is now charcoal. still eating it',
    // 34 snowboard spraying powder, cocky smirk
    'powder day! sorry about your face, camera',
    // 35 collapsed after race, medal, asleep with a happy tear
    'finished. can\'t feel my legs. worth it',
    // 36 paraglider launch at golden hour, holding her breath
    'trust me, the wind knows what it\'s doing 🪂',
    // 37 rock waterslide into a canyon pool, screaming
    'nature built a waterslide. i HAD to',
    // 38 paddleboard on a clear lake from above, slow wink
    'water so clear i can see all my bad decisions',
    // 39 map upside down, friend facepalms, totally lost
    'we\'re not lost. we\'re exploring. (we\'re lost)',
    // 40 ridge run in silhouette, headlamp, tired but blissful
    'ultra run, km 60. legs gone, vibes immaculate',
    // 41 sandboarding on a dune, proud, eyes closed
    'trust me, it\'s like snowboarding but hotter',
    // 42 splashing you from her kayak, wink, tongue out
    'you\'re wet anyway. relax',
    // 43 night trail run with fireflies, amazed by the fireflies
    'lost the trail. found fireflies',
    // 44 rope bridge over a jungle gorge, pretending to be brave
    'trust me, it\'s totally safe. mostly',
    // 45 splashing you from her kayak, wink, tongue out
    'you\'re wet anyway. relax',
    // 46 splashing you from her kayak, facing you, wink, tongue out
    'you\'re wet anyway. relax',
    // 47 yawning in a hammock over the jungle at dawn
    'slept great. only fell out twice',
    // 48 a monkey steals her sunglasses, offended pout
    'they look better on him and i\'m furious',
  ],
  rin: [
    // 1 rooftop yoga at sunrise
    'the city wakes up. i was already here',
    // 2 aerial silks high above floor
    'up here it is very quiet',
    // 3 pilates reformer from above
    'reformer, arm series. breathe. repeat.',
    // 4 karate kata in a dojo
    'one punch. a thousand repetitions.',
    // 5 kendo strike
    'kendo practice. he did not see it coming.',
    // 6 bouldering wall, looking back
    'the wall is patient. so am i.',
    // 7 tai chi, old men copying badly
    'my tai chi class. they are trying their best.',
    // 8 ballet barre in the mirror
    'barre stretch. the mirror never lies.',
    // 9 handstand in empty gym
    'empty gym. straight line. silence.',
    // 10 meditating under waterfall
    'the waterfall is cold. i did not notice.',
    // 11 offering matcha on tatami
    'training is over. tea? 🍵',
    // 12 slackline balance
    'balance is just stillness that moves.',
    // 13 splits selfie on mat
    'full splits. you may clap now.',
    // 14 kyudo archery at golden hour
    'breathe. release. the target never argues',
    // 15 rowing a scull on a misty lake
    '6 a.m. lake. nobody else awake. perfect',
    // 16 tea among exhausted students in the dojo
    'class is over. they are not okay. i am fine 🍵',
    // 17 spinning kick into a pad
    'calm face. fast feet.',
    // 18 tree pose reflected in a garden pond
    'tree pose by the pond. the koi are judging',
    // 19 lotus from above, candles and tea
    'sit. breathe. do not check your phone (says me, on my phone)',
    // 20 on top of a parkour wall at dusk
    'the wall was tall. i was taller',
    // 21 cartwheel on a forest trail
    'gravity is a suggestion',
    // 22 whisking matcha after training
    'the best part of training is after',
    // 23 balance pose over rice terraces
    'found a quiet spot. stayed an hour',
    // 24 tai chi, old men copying badly
    'my tai chi class. they are trying their best.',
    // 25 rowing a scull towards you on a misty lake
    '6 a.m. lake. nobody else awake. perfect',
    // 26 tea among exhausted students in the dojo
    'class is over. they are not okay. i am fine 🍵',
    // 27 spinning kick into a pad
    'calm face. fast feet.',
    // 28 lotus, one eye open, peeking at her phone
    'sit. breathe. do not check your phone (says me, on my phone)',
    // 29 on top of a parkour wall at dusk
    'the wall was tall. i was taller',
    // 30 leaping between boulders on a forest trail
    'gravity is a suggestion',
    // 31 whisking matcha after training
    'the best part of training is after',
    // 32 tai chi, holding the ball, old men copying badly
    'my tai chi class. they are trying their best.',
    // 33 tea in the dojo, two exhausted students
    'class is over. they are not okay. i am fine 🍵',
    // 34 staff practice at a temple, eyes closed
    'slow is smooth. smooth is quiet',
    // 35 catching a falling leaf in the rain
    'day 412. caught it',
    // 36 wrapping her wrist, cold sideways look
    'you\'re late. warm up',
  ],
  // pets
  hana: [
    // 1 Mochi asleep on her head, laptop
    'working from home with a mochi hat. can\'t move',
    // 2 Sumi pushing coffee off the table
    'sumi looked me in the eyes and did it anyway',
    // 3 both cats in one box
    'bought them a bed. they chose the box. obviously',
    // 4 brushing Mochi, fur cloud
    'brushed mochi once. made a second cat',
    // 5 laser pointer pounce
    'laser pointer time, my favorite cardio',
    // 6 Sumi on windowsill at sunset
    'sunset with sumi. she pretends she doesn\'t like me',
    // 7 Mochi stealing ham
    'mochi, that was MY sandwich',
    // 8 blanket fort, glowing eyes
    'blanket fort. two roommates. four glowing eyes',
    // 9 Sumi asleep across her neck
    'new scarf. it purrs. it bites if i move',
    // 10 Mochi furious in the sink
    'bath day. mochi will never forgive me 🛁',
    // 11 both cats in her lap
    'can\'t get up, cats are on me. that\'s the law',
    // 12 Sumi batting her phone mid-selfie
    'tried to take a selfie. sumi said no',
    // 13 cat birthday, tuna cake
    'happy birthday to my babies 🎂 tuna cake only',
    // 14 asleep on the sofa under both cats, from above
    'i live here now. under them. forever',
    // 15 Sumi knocks an ornament off the tree
    'sumi has decided the tree must fall 🎄',
    // 16 Mochi in a hand-knitted sweater
    'knitted mochi a sweater. he hates it. he looks perfect',
    // 17 both cats watching the rain
    'the rainy day committee is now in session ☔',
    // 18 vet day, Mochi refuses the carrier
    'vet day. mochi has chosen violence',
    // 19 POV: opening a can, both cats staring
    'you opened ONE can and now you have two best friends',
    // 20 cat yoga, both cats in the way
    'cat yoga: they do nothing, i do everything',
    // 21 Mochi asleep in her beanie
    'that was my hat. it is his hat now',
    // 22 Sumi on top of the bookshelf
    'she will come down when she decides',
    // 23 cats fighting over one sunbeam
    'one sunbeam. two cats. zero peace',
    // 24 cats in the knitting yarn
    'knitting update: there is no scarf',
    // 25 Sumi pushing coffee off the table, drawn again
    'sumi looked me in the eyes and did it anyway',
    // 26 the same laser pointer pounce, Sumi's back legs right
    'laser pointer time, my favorite cardio',
    // 27 cat birthday, both cats in her arms, tuna cake
    'happy birthday to my babies 🎂 tuna cake only',
    // 28 POV from above: opening a can, both cats staring, Hana laughing on the kitchen floor
    'you opened ONE can and now you have two best friends',
    // 29 laser pointer by the fire, both cats crouched in front of the red dot
    'laser pointer time, my favorite cardio',
    // 30 opening a can at the kitchen counter, a cat on each side
    'you opened ONE can and now you have two best friends',
    // 31 Mochi in the clean laundry, warm towel
    'fresh laundry. now with 40% more cat',
    // 32 three heads out of the kotatsu
    'we live here now. send tangerines',
  ],
  sol: [
    // 1 bite suit, Malinois leaping
    'protection day. she bites the sleeve, not me. usually',
    // 2 puppy's first paw
    'first paw ever! proud trainer moment',
    // 3 night walk, Taco refusing to move
    'taco has decided we are done walking. again',
    // 4 bite suit hero pose, German Shepherd
    'my good boy, sitting at attention. told you he\'d listen',
    // 5 morning puppy class sit
    'everyone sit! ...almost everyone',
    // 6 puppy chaos, stolen clicker
    'lost my shoelaces and my clicker to the puppy gang',
    // 7 Taco asleep belly-up on her lap
    'certified dog trainer. can\'t train my own corgi',
    // 8 Border Collie agility jump
    'agility day! this collie is faster than me',
    // 9 calming nervous Rottweiler
    'big scared boy. we\'re taking it slow 🧡',
    // 10 pack of five heeling on a street
    'five dogs, five loose leashes. wanna learn a trick?',
    // 11 Husky sit-stay, ball rolling past
    'ball rolled right by. he didn\'t move. legend',
    // 12 teaching viewer leash walking
    'your puppy pulls? hold the leash like this. i\'ll show you',
    // 13 carrying Taco home
    'taco refused to walk, so now i\'m his taxi',
    // 14 Taco in a raincoat refuses the rain
    'taco looked at the rain and said no. a corgi of principle',
    // 15 scent-work Beagle and the boxes
    'nose work class. this beagle is a genius 🐶',
    // 16 Labrador dock dive
    'that\'s a personal record, buddy!! 🏊',
    // 17 puppy graduation selfie
    'puppy class graduation. i\'m not crying, you\'re crying 🎓',
    // 18 Taco sits for pizza, friend shocked
    'taco only knows one trick. it\'s \'sit when there\'s pizza\'',
    // 19 Dutch Shepherd "out" at night
    'and... out. clean release. good boy 🧡',
    // 20 sunset beach run with five dogs
    'sunset run with the pack. best office in the world',
    // 21 seven dogs in a down-stay at sunrise
    'six out of seven. we\'ll get there, Biscuit',
    // 22 asleep under a pile of dogs
    'nap time is also training. trust me',
    // 23 teaching you to heel in the park
    'see? he\'s watching you now. good job',
    // 24 Taco kisses her cheek
    'he ignores every command. except this one',
    // 25 puppy shakes off its bath, foam beard
    'who trained who here',
    // 26 forehead to forehead with a German Shepherd
    'his last class today. i\'m not crying',
    // 27 puppy's first paw, face to face on the mat
    'first paw ever! proud trainer moment',
    // 28 Taco in a raincoat refuses to walk in a rainy park
    'taco looked at the rain and said no. a corgi of principle',
    // 29 scent-work Beagle and the boxes on a lawn
    'nose work class. this beagle is a genius 🐶',
    // 30 Dachshund balances a biscuit on his nose, Sol holds her breath
    'wait... wait... waaait... 🦴',
    // 31 from the floor behind Taco, looking up at the pizza she eats
    'taco only knows one trick. it\'s \'sit when there\'s pizza\'',
    // 32 Biscuit on his back, facepalm, six dogs in a down-stay
    'six out of seven. we\'ll get there, Biscuit',
    // 33 asleep against the sofa with three dogs, from the front
    'nap time is also training. trust me',
    // 34 Taco licks her cheek on the porch steps
    'he ignores every command. except this one',
  ],
  yara: [
    // 1 Churro in a dragon costume
    'behold sir churro, fearsome dragon of the hay pile',
    // 2 Mocha in a santa hat
    'mocha claus is coming to town 🎄',
    // 3 guinea pigs sharing one lettuce leaf
    'one lettuce leaf, two guinea pigs, zero sharing',
    // 4 rats peeking from hoodie pocket
    'pepper and ghost, my pocket passengers',
    // 5 Duchess dust bath
    'her majesty duchess is taking her dust bath. do not disturb',
    // 6 Pepper whispering in her ear
    'pepper just told me a secret and i can\'t stop laughing',
    // 7 garden picnic with every pet
    'picnic with the whole squad. nobody brought napkins',
    // 8 spinning with Mocha, Churro zoomies
    'mocha is spinning, churro is doing zoomies, i am happy',
    // 9 Ghost stealing her cookie
    '"this cookie is mine now," said ghost',
    // 10 Duchess in her lap
    'softest fur in the universe. duchess allows one pet',
    // 11 rats in her maze, stopwatch
    'maze trial #4. pepper beat his record!',
    // 12 guinea pigs screaming at the fridge
    'opened the fridge. the guinea pigs started screaming',
    // 13 all five asleep in a pile
    'all five asleep in one pile. shh 🧡',
    // 14 Pepper and Ghost ruin her notes
    'my study group (they ate my notes)',
    // 15 Churro's cucumber birthday cake
    'churro turned 3!! the cake is 100% cucumber 🎂',
    // 16 Duchess in a crown on a cushion
    'her majesty duchess will now accept your compliments 👑',
    // 17 guinea pig pirate ship from above
    'captain churro and first mate mocha set sail 🏴‍☠️',
    // 18 POV: Pepper takes the blueberry
    'blueberry tax collected by pepper 🫐',
    // 19 Mocha's first snow, scarf, reflection
    'mocha\'s first snow. he\'s thinking about it ❄️',
    // 20 movie night with all five
    'movie night with the whole gang. duchess picked the film',
    // 21 board game with the pets
    'Churro rolled a 6. Mocha demands a recount',
    // 22 the rats raid the cookie jar
    'caught red-pawed. they\'re not even sorry',
    // 23 rats in her hair
    'my two favourite hair accessories',
    // 24 tiny restaurant date for the rats
    'table for two. the chef is nervous',
    // 25 rat zoomies on the bed
    'zoomies at midnight. nobody sleeps',
    // 26 cardboard rocket with the rats
    'mission control to Pepper: you are cleared for snacks',
    // 27 rainy street, Mocha peeking out of her raincoat
    'rainy walk. mocha got the best seat ☔',
    // 28 Halloween witch, Ghost dressed as a ghost on her palm, Pepper on her hat
    'ghost dressed up as a ghost. genius 🎃',
    // 29 painting Duchess's royal portrait in the attic
    'duchess has rejected eleven portraits so far',
    // 30 greenhouse, one tiny carrot, Mocha in a flower pot
    'six months of gardening. one carrot. worth it 🥕',
    // 31 nap with all five in one small bed, true sizes
    'all five asleep in one pile. shh 🧡',
    // 32 stargazing on the roof with Pepper and Ghost
    'pepper heard the moon is made of cheese 🌙',
    // 33 Mocha's first snow, no reflection
    'mocha\'s first snow. he\'s thinking about it ❄️',
    // 34 board game with Mocha, Pepper and Ghost, seen from the board
    'Mocha rolled a 6. Pepper is eating the dice',
    // 35 the same cookie jar raid, a proper jar
    'caught red-pawed. they\'re not even sorry',
    // 36 hammock in summer, Mocha asleep on her
    'same page for an hour. mocha is asleep',
    // 37 board game with Pepper and Ghost, seen from the board, Pepper on the dice
    'Pepper says that counts as a 6',
  ],
  pip: [
    // 1 Mango and Kiwi cuddled on her shoulder
    'my shoulder is a love seat now',
    // 2 Mango tugging her braid
    'mango is trying to take my braid home',
    // 3 Kiwi asleep in cupped hands
    'kiwi fell asleep in my hands. never moving again',
    // 4 both birds nesting in her hair
    'is there something in my hair? i didn\'t notice',
    // 5 bath time splashing in a dish
    'bird bath! i\'m wetter than they are',
    // 6 Mango shredding homework
    'mango ate my homework. literally. confetti',
    // 7 Kiwi beak kiss on her nose
    'kiwi kisses! tiny beak, big love',
    // 8 sharing mango at breakfast
    'mango eating mango. the name was always right 🥭',
    // 9 Lima arrives, judged
    'meet lima! mango and kiwi are... thinking about it',
    // 10 birds on the teacup rim
    'tea for one, birds for two',
    // 11 Mango flying at the camera
    'MANGO COME BACK. mango will not come back',
    // 12 all three lined up on her arm
    'all three on one arm! we\'re a team now',
    // 13 asleep in her cardigan hood at sunset
    'sunset nap in my hood. i\'m whistling quietly',
    // 14 Mango typing on her laptop
    'mango is writing my emails now. sorry in advance',
    // 15 Kiwi in her dungaree pocket
    'pocket kiwi. the best kind of kiwi 💚',
    // 16 Lima and Kiwi share millet
    'lima and kiwi are officially besties. mango is jealous',
    // 17 balcony plants, all three birds
    'plant day. the birds are "helping" 🌱',
    // 18 Mango screaming at the camera
    'mango has an opinion. mango ALWAYS has an opinion',
    // 19 whistling duet with Kiwi, ukulele
    'duet practice. kiwi is the better singer, honestly 🎶',
    // 20 Halloween pumpkin with Mango and Kiwi
    'spooky birds have entered the chat 🎃',
    // 21 picnic, birds on her arm
    'picnic for four. i got one bite',
    // 22 Mango versus the mirror
    'he thinks there\'s another Mango. there isn\'t. one is plenty',
    // 23 Kiwi on her head, cross-eyed
    'hat status: alive',
    // 24 watching raindrops with the birds
    'they each picked a raindrop. Kiwi\'s is winning',
    // 25 jumping into the autumn leaves
    'Kiwi found THE leaf. we can go home',
    // 26 Mango walks over her painting
    'he says it was missing something',
    // 27 Mango tugging her braid, the kitchen shelf above
    'mango is trying to take my braid home',
    // 28 Kiwi asleep in cupped hands, bookshelf and lamp above
    'kiwi fell asleep in my hands. never moving again',
    // 29 bath time in a dish, shelf and copper pans above
    'bird bath! i\'m wetter than they are',
    // 30 Kiwi beak kiss at the arched window, a left hand
    'kiwi kisses! tiny beak, big love',
    // 31 Kiwi in her dungaree pocket, one continuous room
    'pocket kiwi. the best kind of kiwi 💚',
    // 32 whistling duet with Kiwi, ukulele, a left hand
    'duet practice. kiwi is the better singer, honestly 🎶',
  ],
  // food
  mei: [
    // 1 soup dumplings, one lifted
    'soup dumplings. 9/10. open up',
    // 2 hand-pulled noodles, filming
    'watching him pull noodles for ten minutes. no regrets',
    // 3 night market, skewers in each hand
    'six skewers, two hands, one night. normal',
    // 4 bubbling hotpot from above
    'hotpot at 2am. spice level: yes',
    // 5 ramen at a counter, sliced egg
    'that egg is perfect. 10/10. i\'m not crying',
    // 6 fried chicken in a pink cone
    'fried chicken cone. 8/10. crunch was loud',
    // 7 dim sum cart, can't say no
    'auntie said one more basket. i can\'t say no',
    // 8 mango sticky rice, coconut pour
    'mango sticky rice. 9/10. sweetest thing i\'ll ever eat',
    // 9 spicy noodle challenge
    'spicy challenge. mascara gone, face unbothered',
    // 10 bao bun held to camera
    'pork belly bao. take a bite, i dare you',
    // 11 bubble tea in the rain
    'pink boba in the rain. 7/10, the rain gets 10',
    // 12 ramen shop window reflection
    'outside the ramen shop again. it\'s a lifestyle',
    // 13 black sesame and dragon fruit soft-serve
    'black sesame x dragon fruit. 11/10. i melted 🍦',
    // 14 corn dog cheese pull
    'cheese pull 9/10. the sugar? 10. don\'t tell anyone',
    // 15 takoyaki stall at 2 a.m.
    'takoyaki at 2 a.m. the only acceptable bedtime',
    // 16 tteokbokki pan from above
    'spicy level: \'are you sure?\' yes. obviously.',
    // 17 rooftop sushi over the city
    'rooftop sushi. city below. 8/10, the view\'s a 10',
    // 18 chilli oil on wontons
    'chilli oil on everything. it\'s a lifestyle 🌶️',
    // 19 konbini haul at 3 a.m.
    'konbini haul at 3 a.m. this is self-care',
    // 20 POV: strawberry daifuku
    'open wide. it\'s strawberry. trust me 🍓',
    // 21 candied strawberry skewer in neon
    'tanghulu. 9/10. the crack is everything',
    // 22 konbini fridge reflection
    'dinner. don\'t judge me',
    // 23 sizzling dumpling plate
    'lacy bottoms. this is the one',
    // 24 soaked on a city crossing in the rain with her bubble tea, no shop
    'pink boba in the rain. 7/10, the rain gets 10',
    // 25 inside the ramen bar, lifting noodles from a big bowl, rain outside
    'inside the ramen shop again. it\'s a lifestyle',
    // 26 in front of the full konbini fridge, arms full, no reflection
    'dinner. don\'t judge me',
    // 27 the same sizzling dumpling plate, sharp all the way up
    'lacy bottoms. this is the one',
    // 28 the same ramen bar, two arms, one hand resting by the bowl
    'inside the ramen shop again. it\'s a lifestyle',
    // 29 shaved ice, pink tongue, fireworks
    'my tongue is pink. 8/10. the fireworks are fine',
    // 30 pork belly on the grill, villain grin
    'nobody touch the tongs. they\'re mine. 10/10',
    // 31 melting over the first bite of mapo tofu
    '...11/10. tell no one',
  ],
  bianca: [
    // 1 wood-fired pizza out of the oven
    'out of the fire and straight into your heart. mamma mia',
    // 2 cracking eggs into the flour well
    'flour, eggs, my two hands. that\'s the whole recipe',
    // 3 twirling spaghetti toward you
    'open wide, i made too much again 😘',
    // 4 giant tiramisu, first spoonful
    'the first spoon of tiramisu is the best. it\'s yours',
    // 5 terrace at sunset, big dish for friends
    'nobody leaves this table hungry. nobody.',
    // 6 three scoops of gelato melting
    'raspberry, pistachio, strawberry. eat fast, it\'s melting!',
    // 7 piping ricotta into cannoli
    'filled to order, like nonna taught me',
    // 8 dimpling focaccia from above
    'poke, poke, olive oil, rosemary. repeat forever',
    // 9 singing into the wooden spoon
    'the sauce needs an aria. the neighbours disagree 🎶',
    // 10 sniffing basil at the market
    'smell this basil and tell me love isn\'t real',
    // 11 ragù cooking since dawn
    'ragù since 6am. patience is an ingredient',
    // 12 asleep after the feast
    'fed fourteen people. taking a tiny nap. don\'t wake me',
    // 13 pink lemon cake and two espressos
    'lemon cake, two espressos. one is for you 😉',
    // 14 beetroot ravioli from above
    'beetroot ravioli. pink pasta is a personality',
    // 15 spinning pizza dough overhead
    'the dough flies. the crowd gasps. i am the show 🍕',
    // 16 POV: lasagna, "eat!"
    'you\'re too thin. eat. that\'s an order',
    // 17 rainy-day raspberry crostata
    'rainy day crostata. the whole street can smell it',
    // 18 singing over beetroot risotto
    'stir. sing. stir. sing. risotto is a love song',
    // 19 wobbling raspberry panna cotta
    'it wobbles because it\'s happy 💕',
    // 20 pineapple on pizza outrage
    'who let him in. WHO. 🍍❌',
    // 21 tasting the sauce, eyes closed
    'needs basil. no. it\'s perfect. i am perfect',
    // 22 presenting a giant cake
    'nobody leaves until it\'s gone',
    // 23 picnic in a lemon grove
    'lunch under the lemons. you\'re invited',
    // 24 pink tagliatelle from above
    'i made enough for six. or for me',
    // 25 dimpling focaccia on a wooden table in a sunny kitchen
    'poke, poke, olive oil, rosemary. repeat forever',
    // 26 the same ragù, nothing mirrored in the lid
    'ragù since 6am. patience is an ingredient',
    // 27 pineapple outrage at the table, pointing at the hand that holds it
    'who let him in. WHO. 🍍❌',
    // 28 winking, a spoonful of sauce by her lips
    'needs basil. no. it\'s perfect. i am perfect',
    // 29 walking in with the cake in both hands, friends clapping
    'nobody leaves until it\'s gone',
    // 30 holding up pink tagliatelle in both hands behind a wooden table
    'i made enough for six. or for me',
    // 31 tossing spaghetti in a parmesan wheel
    'yes, the bowl is cheese. you\'re welcome',
    // 32 cold pasta at 2 a.m., shh
    'cold pasta at 2 a.m. you saw nothing',
  ],
  lulu: [
    // 1 reaching for the top of a macaron tower
    'the top macaron is always the best one. i need it',
    // 2 strawberry shortcake, peeking from behind her camera
    'shortcake first, photo second. okay photo first',
    // 3 jiggly soufflé pancakes, syrup mid-pour
    'look at them jiggle!! 🥞 i\'m so happy',
    // 4 doughnut wall, looking back over her shoulder
    'a whole wall of doughnuts. help me pick one?',
    // 5 crêpe stall at a dusk street market
    'strawberry crêpe at sunset. best way to end a day',
    // 6 cotton candy selfie at the fair
    'cotton candy bigger than my head 🍭',
    // 7 raspberry tart from above
    'too pretty to eat. eating it anyway',
    // 8 giant sundae, holding out a spoon to share
    'it\'s way too big for one. here, open up 🍓',
    // 9 strawberry dipped in the chocolate fountain
    'chocolate fountain. i\'m not leaving',
    // 10 decorating cupcakes, frosting on her nose
    'is there frosting on my nose? …don\'t tell me',
    // 11 rainy café window, parfait
    'rainy day, warm café, strawberry parfait. perfect',
    // 12 parfait in focus, writing in her notebook
    'writing down every dessert i\'ve ever loved 📓',
    // 13 blowing out birthday candles
    'made a wish. it\'s about you 🎂',
    // 14 mille crêpe slice, camera
    '20 layers of crêpe. i counted. twice 📸',
    // 15 strawberry mochi ice cream close-up
    'mochi ice cream. cutest thing i ate all week',
    // 16 croquembouche window, looking back
    'café #147 on the list. this tower is illegal',
    // 17 cracked macarons, friend laughing
    'macaron attempt #4. we don\'t talk about 1-3',
    // 18 POV: giant strawberry bingsu
    'strawberry bingsu big enough for three. it\'s for one',
    // 19 churros at a winter night market
    'winter market churros. cold hands, warm heart',
    // 20 café notebook and red velvet from above
    'the list is now 301 cafés. it only grows',
    // 21 staring up at a tiered cake
    'i\'m not crying. it\'s just so beautiful',
    // 22 crêpe at a night café window
    'one more stop on the list ❄️',
    // 23 fighting over the last strawberry
    'the last strawberry is MINE',
    // 24 the same doughnut wall, no camera
    'a whole wall of doughnuts. help me pick one?',
    // 25 the same croquembouche window, no camera
    'café #147 on the list. this tower is illegal',
    // 26 the same cracked macarons, disappointed, a small tear
    'macaron attempt #4. we don\'t talk about 1-3',
    // 27 the same café notebook, its photos turned to face her
    'the list is now 301 cafés. it only grows',
    // 28 a tray with one of each, about to fall
    'i said i\'d take one. of each',
    // 29 dango under the cherry trees, cheeks full
    'can\'t talk. blossoms. dango. bye',
    // 30 crème brûlée torch, scared
    'the recipe said "gently". the recipe is a liar',
  ],
  ama: [
    // 1 shaking a cocktail behind a pink-lit bar, sliders on the counter
    'shaken, not stirred. sliders on the house 😉',
    // 2 raspberry martini with a sugared rim, spiced nuts, a rose petal
    'one petal, one martini, one you. perfect',
    // 3 flaming an orange peel over an old fashioned, truffle fries
    'playing with fire again. fries make it fine 🔥',
    // 4 backless dress on a rooftop at dusk, pink spritz and olives
    'sunset, spritz, city lights. you coming up?',
    // 5 beach tiki bar at sunset, coconut drinks and coconut shrimp
    'tiki bar is open. shrimp first, then dancing 🥥',
    // 6 selfie with a frozen strawberry margarita, chips and guac
    'frozen marg and guac. don\'t judge, join me 🍓',
    // 7 tapas and two pink gin and tonics from above
    'two gins, one table, way too many tapas. one seat left',
    // 8 sliding a pink cocktail across the bar to you
    'this one\'s for you. on me 🍸',
    // 9 a cherry dropping into a pink sour
    'cherry on top. always',
    // 10 laughing in a booth with friends, pink shots, burgers and fries
    'one more round they said. it\'s never one more round',
    // 11 her reflection in the back-bar mirror, negroni and cheese board
    'negroni, cheese and a mirror. i see you looking 👀',
    // 12 pink paloma and pretzels on a sunny windowsill
    'afternoon paloma. salt on the rim and the pretzels',
    // 13 side profile with pink champagne and oysters at midnight
    'midnight, champagne, oysters. you know the rest 🥂',
    // 14 rooftop pool bar, frozen daiquiri
    'pool bar, frozen daiquiri, zero plans 🍓',
    // 15 smoked cocktail under a cloche
    'lift the lid, let the smoke out. that\'s the show 💨',
    // 16 POV: teaching you to shake
    'hold it like this. now shake like you mean it 😉',
    // 17 3 a.m. diner milkshake after the club
    '3 a.m. diner after the club. pink milkshake, no regrets',
    // 18 pouring a champagne tower
    'champagne tower: built it, poured it, toasted it 🥂',
    // 19 yacht spritz and oysters at sunset
    'spritz o\'clock at sea. the oysters agree',
    // 20 Christmas punch selfie
    'my holiday punch recipe is classified. the wink is free',
    // 21 blowing out a flaming shot
    'make a wish first',
    // 22 rooftop bar at night
    'friday rush. i love it here',
    // 23 midnight toast on the bar
    'to us 🥂',
    // 24 piano bar, raspberry cocktail
    'slow song, strong drink',
    // 25 closer at the tiki bar at sunset, chin on her hand, coconut drink and coconut shrimp
    'tiki bar is open. shrimp first, then dancing 🥥',
    // 26 the same booth with friends, every shot held by a hand
    'one more round they said. it\'s never one more round',
    // 27 the same flaming shot, close up, the bar behind her drawn again
    'make a wish first',
    // 28 rooftop bar at night from below, pouring a pink cocktail into a huge glass
    'friday rush. i love it here',
    // 29 the same rooftop pour, a normal coupe glass right under the shaker
    'friday rush. i love it here',
    // 30 mulled wine by the fire, fondue
    'snowed in. what a shame. come closer',
    // 31 hungover brunch, sunglasses down
    'we said one drink. ONE',
  ],
  // travel
  lena: [
    // 1 Norwegian fjord, legs dangling
    'feet over the fjord. quiet morning',
    // 2 northern lights over red cabin
    'the sky danced all night. i stayed in the doorway',
    // 3 Icelandic waterfall, tiny at its foot
    'i feel very small here. that\'s good',
    // 4 Swiss train over stone viaduct
    'train over the alps. my face was on the glass',
    // 5 Dolomites sunrise, thermos
    'sunrise in the dolomites, hot chocolate in hand',
    // 6 turquoise glacier lake, canoe
    'the water really is this color. no filter',
    // 7 Patagonia, wind whipping braid
    'patagonia wind tried to steal my braid',
    // 8 blue glacier ice cave
    'inside the glacier. everything is blue and quiet',
    // 9 Scottish Highlands mist, stone bridge
    'misty highlands. said good morning to the hills',
    // 10 mountain hut window, cocoa, stars
    'hut night, cocoa, a thousand stars ✨',
    // 11 snowy summit selfie above clouds
    'summit! above the clouds. brought too much chocolate',
    // 12 Lofoten red fishing huts
    'red huts, blue water. lofoten is a dream',
    // 13 mirror lake reflecting the peak
    'the lake copies the mountain. and me',
    // 14 dog sled across a frozen lake
    'the dogs know the way. i just hold on',
    // 15 Kirkjufell at blue hour
    'kirkjufell at blue hour. i forgot to breathe',
    // 16 Faroe Islands waterfall into the sea
    'a waterfall falling into the ocean. the faroes are unreal',
    // 17 rowing to Lake Bled church at dawn
    'rowing to the island church before anyone wakes up',
    // 18 Mount Fuji in winter, hot chocolate
    'fuji in winter. my hot chocolate went cold staring at it',
    // 19 ice hotel selfie
    'slept in a room made of ice. would freeze again',
    // 20 on the Trolltunga ledge
    'trolltunga. 10 hours of hiking for this one step',
    // 21 train window reflection
    'the slow train is the best train',
    // 22 arms out over a glacier valley
    'made it. the chocolate didn\'t',
    // 23 a Highland cow steals her lunch
    'he wanted the cheese one',
    // 24 hot spring under the stars
    'snow in my hair. warm everywhere else',
    // 25 Patagonia, wind whipping braid, open sky over her head
    'patagonia wind tried to steal my braid',
    // 26 sled across a frozen lake, the dogs out of the picture
    'the dogs know the way. i just hold on',
    // 27 on the slow train, no reflection in the window
    'the slow train is the best train',
    // 28 a marmot wants her chocolate, Lake Moraine
    'the toll is one square of chocolate',
    // 29 rain at the Plitvice waterfalls, in awe
    'counted 40 waterfalls. started over. 41',
  ],
  marisol: [
    // 1 diving off a Maldives bungalow deck
    'first in the water, as always 💙',
    // 2 Santorini infinity pool, blue domes
    'santorini view, but you\'re looking at me 😉',
    // 3 yacht bow off Capri
    'capri from the yacht. wish you were here, kind of',
    // 4 Copacabana shoreline with a coconut
    'copacabana walk. coconut in hand, heads turning',
    // 5 floating in a Mexican cenote
    'floating in a cenote. the light found me',
    // 6 jumping off a boat, Amalfi coast
    'amalfi coast cannonball. try to keep up',
    // 7 snorkelling with sea turtles
    'swam with turtles today. they liked me too',
    // 8 paddleboard, Bora Bora blue hour
    'blue hour in bora bora. paddle over here?',
    // 9 Seychelles granite boulders
    'seychelles rocks. i add a shell to my collection',
    // 10 paddling out to a Hawaiian wave
    'paddling out. watch me catch this one',
    // 11 long-tail boat in Thailand
    'thailand from the front of the boat. hi 😘',
    // 12 Singapore rooftop pool at night
    'rooftop pool, city lights, one wink just for you',
    // 13 beach bonfire, blue sarong dress
    'bonfire on the beach. come sit closer',
    // 14 Navagio shipwreck beach from above
    'found a shipwreck. kept a shell, left the ship 😘',
    // 15 Whitehaven Beach sand swirls
    'whitehaven sand is so white it squeaks',
    // 16 Tulum ruins, looking back
    'tulum ruins, turquoise sea and me. pick your favourite',
    // 17 Maldives sandbank at sunrise
    'my own private sandbank. population: me',
    // 18 Bahamas swimming pigs
    'the bahamas pigs swim better than my exes 🐷',
    // 19 Blue Grotto of Capri reflection
    'the water glows blue in here. so do i 💙',
    // 20 Sarakiniko white rocks, Milos
    'sarakiniko looks like the moon, but with better swimwear',
    // 21 float selfie in a lagoon
    'floating. thinking about you. jk. floating',
    // 22 cliff jump in Croatia
    'first in. always 💙',
    // 23 blue-hour walk out of the sea in Bali
    'meet me at the bar? 😉',
    // 24 diving off a Maldives bungalow deck
    'first in the water, as always 💙',
    // 25 kneeling at Navagio with a shell to her ear, the shipwreck behind
    'found a shipwreck. kept a shell, left the ship 😘',
    // 26 at the helm off Mallorca, captain's hat
    'captain says you\'re late',
    // 27 swing over the water in Zanzibar
    'my office. don\'t be jealous',
    // 28 blowing a kiss from a convertible in Havana
    'get in. i\'m not asking twice 💋',
  ],
  juno: [
    // 1 New York rooftop at blue hour
    'found the best rooftop in nyc. not telling you where',
    // 2 Tokyo crossing at night, rain
    'shibuya in the rain. a thousand umbrellas, one shot',
    // 3 Eiffel Tower from a Paris balcony at dawn
    'paris at dawn from a secret balcony 🥐',
    // 4 red double-decker on a London bridge
    'waited 40 minutes for the bus to line up. worth it',
    // 5 Hong Kong skyline from the ferry
    'the hong kong skyline from the ferry. three rolls of film',
    // 6 Seoul palace gate, blue lanterns
    'seoul palace at night, lanterns everywhere',
    // 7 Dubai from a sky-high window
    'dubai from up here looks like a toy city',
    // 8 Venice gondola under a bridge
    'venice gondola shot. the gondolier posed for me',
    // 9 Sagrada Família towers
    'sagrada família. still not finished, still perfect',
    // 10 Istanbul ferry with seagulls
    'istanbul ferry. the seagulls wanted my simit',
    // 11 yellow Lisbon tram uphill
    'lisbon tram, blue tiles, sore legs. 30k steps',
    // 12 Prague bridge in morning fog
    'prague bridge at 6am, fog only. worth the alarm',
    // 13 Amsterdam canals by bike
    'amsterdam by bike. keep up, cutie ✌️',
    // 14 Singapore Supertrees at night
    'supertrees at night. this city is from the future',
    // 15 Golden Gate in the fog
    'golden gate playing hide and seek in the fog',
    // 16 selfie on the Bund, Shanghai
    'the bund at night. took 400 photos. kept 1',
    // 17 Trevi Fountain coin toss
    'coin in the trevi. means i\'ll be back. obviously',
    // 18 POV: Copenhagen's Nyhavn by boat
    'nyhavn from the water. every house is a postcard',
    // 19 Chicago L platform at night
    'the L at night. loud, rattly, perfect',
    // 20 Sydney ferry, Opera House
    'sydney ferry, opera house, perfect light. i\'m never leaving',
    // 21 Seoul observation deck at night
    'found the view. you\'re welcome',
    // 22 peeking out from behind her camera
    'caught you',
    // 23 pigeons burst around her in Venice
    'i came for the photo. the pigeons came for me',
    // 24 red double-decker on a London bridge
    'waited 40 minutes for the bus to line up. worth it',
    // 25 Seoul observation deck at night
    'found the view. you\'re welcome',
    // 26 London at blue hour, the red bus on the bridge below Big Ben
    'waited 40 minutes for the bus to line up. worth it',
    // 27 on a rooftop wall over Seoul at night
    'found the view. you\'re welcome',
    // 28 blue rooftop court in Hong Kong, smirk
    'the elevator said "no access". cute',
    // 29 running late over the Brooklyn Bridge
    'the light lasts 4 minutes. RUN',
    // 30 freezing across from the Budapest Parliament
    'can\'t feel my fingers. took 200 photos',
  ],
  priya: [
    // 1 Petra's Treasury through the canyon
    'walked the siq and then... petra. i gasped out loud',
    // 2 Machu Picchu clouds, llama
    'machu picchu with my new llama friend',
    // 3 Taj Mahal reflected in its pool
    'the taj mahal, twice. sketch #1 of many',
    // 4 Giza pyramids at sunrise from a camel
    '4,500 years old and still the best view. pyramids!',
    // 5 Angkor Wat dawn, lotus pond
    'angkor wat at dawn. history class come to life',
    // 6 Great Wall over blue hills
    'the great wall keeps going and so do my legs',
    // 7 Cappadocia hot-air balloon basket
    'sketching cappadocia from a balloon. hands shaking',
    // 8 Chefchaouen blue streets, sketching on a step
    'got lost in chefchaouen on purpose. sketched every door',
    // 9 Grand Canyon at sunset
    'millions of years in one canyon. sunset did the rest',
    // 10 Uyuni salt flat mirror
    'walking on the sky in uyuni',
    // 11 Easter Island stone heads
    'the moai and i had a staring contest. they won',
    // 12 Kyoto red torii tunnel, looking back
    'a thousand torii gates. follow me? ⛩️',
    // 13 Milky Way over desert tent
    'desert night, milky way, guidebook closed',
    // 14 sketching at Stonehenge at dawn
    'stonehenge at dawn. still no idea how they did it 🤯',
    // 15 Chichén Itzá pyramid
    'el castillo at chichén itzá. sketched every step',
    // 16 Borobudur stupas at sunrise
    'borobudur at sunrise. 72 stupas, 1 very happy nerd',
    // 17 gasp inside the Colosseum
    'the colosseum. reading every plaque out loud, sorry',
    // 18 sketching Neuschwanstein in snow
    'a real fairy-tale castle. yes, i\'m sketching the towers',
    // 19 soaked at Iguazu Falls
    'iguazu falls. soaked, deafened, completely in love 🌈',
    // 20 sketch of the Library of Celsus, Ephesus
    'the library of celsus. imagine the late fees',
    // 21 sketching the Leshan Buddha
    'how do you sketch something this big? slowly',
    // 22 sketching tiles in Isfahan
    'every tile is different. i checked',
    // 23 the Alhambra reflected at blue hour
    'i read about this place for years',
    // 24 the Registan in Samarkand
    'got lost twice. worth it both times',
    // 25 Petra's Treasury through the canyon, notebook closed
    'walked the siq and then... petra. i gasped out loud',
    // 26 Machu Picchu clouds, llama eating her hat
    'machu picchu with my new llama friend',
    // 27 Taj Mahal through an archway
    'the taj mahal, twice. sketch #1 of many',
    // 28 Giza pyramids at sunrise from a camel, notebook closed
    '4,500 years old and still the best view. pyramids!',
    // 29 Cappadocia hot-air balloon basket, notebook closed
    'sketching cappadocia from a balloon. hands shaking',
    // 30 sitting by a blue door in Chefchaouen, a cat asleep beside her
    'got lost in chefchaouen on purpose. sketched every door',
    // 31 Grand Canyon at sunset, notebook on the rock
    'millions of years in one canyon. sunset did the rest',
    // 32 Stonehenge at dawn, behind her notebook
    'stonehenge at dawn. still no idea how they did it 🤯',
    // 33 Chichén Itzá pyramid, behind her notebook
    'el castillo at chichén itzá. sketched every step',
    // 34 Borobudur stupas at sunrise, behind her notebook
    'borobudur at sunrise. 72 stupas, 1 very happy nerd',
    // 35 gasp inside the Colosseum, notebook closed
    'the colosseum. reading every plaque out loud, sorry',
    // 36 Neuschwanstein in snow, notebook closed on the railing
    'a real fairy-tale castle. yes, i\'m sketching the towers',
    // 37 looking up at the Leshan Buddha, behind her notebook
    'how do you sketch something this big? slowly',
    // 38 the Alhambra reflected at blue hour, seen from behind
    'i read about this place for years',
    // 39 the Registan in Samarkand, notebook closed
    'got lost twice. worth it both times',
    // 40 pointing at the giants of Abu Simbel
    'they MOVED it. the whole mountain. ask me how',
    // 41 windy viewpoint at Meteora, holding her hat
    '600 years up there and nobody lost a hat?',
  ],
};
