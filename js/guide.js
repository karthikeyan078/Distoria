// What the player is told, per checkpoint.
// tasks: narrated in the short cutscene when each task begins (why, and what the goal is).
// steps: the instruction card, also spoken. Keys come from each level's guideKey().
const GUIDE = {
  1: {
    tasks: [
      'Liyan is now under two centimetres tall, down on the office floor. The way back to normal size starts with Peter’s computer, up on the desk. Find a way up and turn it on.',
      'The computer is on, but it is locked. Peter hid clues to his password around the desk. Find all three, then type the password by jumping on the keys.',
      'We are in. Peter’s calibration file can help reverse the shrink. Use the giant mouse to open the folder called Calibrated Files.',
      'The folder is open. Now find Peter’s USB drive, plug it into the computer, and copy the calibration file onto it.',
    ],
    steps: {
      shard: 'Walk to the glowing shard near the chair wheel and press E to pick it up.',
      siphon: 'Aim at the paper ball and hold the right mouse button. It shrinks, and you store its mass.',
      eraser: 'Go to the pink eraser under the hanging cable. Aim at it and hold the left mouse button to make it bigger.',
      climb: 'Stand on the eraser and press E to grab the cable. Hold W to climb. Hold Shift to climb faster.',
      power: 'Make steps to the power button on the tower. Grow the sticky note pad and the tape dispenser, climb them, then press E at the button.',
      clues: 'Find three clues: a note behind the monitor, a note by the pen cup, and the side of the mug that faces the monitor. Press E to read each one.',
      type: 'Take the word on the mug and move each letter one step forward. Jump on those keys. Then land hard on Enter from a high place.',
      folder: 'Shrink the mouse with the right mouse button, carry it with E, and put it down to move the cursor. Grow it back, then jump on its left button.',
      cup: 'Shrink the pen cup with the right mouse button. The USB drive will fall out.',
      usb: 'Shrink the USB drive, then press E to pick it up.',
      port: 'Carry the USB drive to the port low on the front of the tower and press E.',
      plug: 'Aim at the USB drive and hold the left mouse button until it fills the port.',
      copy: 'Move the cursor onto the calibration core file, then jump on the left mouse button to copy it.',
    },
  },
  2: {
    tasks: [
      'The Phase Emitter is leaking energy, and touching it would be deadly. Build a protective suit from three things on the desk. Watch out for the cat. It hunts by sight and by sound.',
      'The suit works. Now calm the emitter down by tuning its three coils. The weight of each coil sets its note.',
      'Something is wrong. The emitter is overloading! Get away from it and survive the lightning.',
      'The emitter is still unstable and could explode. Peter left emergency instructions. Drain the three coils in the right order to shut it down.',
    ],
    steps: {
      cap: 'Find the blue pen cap. Hold the right mouse button to shrink it, then press E to take it.',
      note: 'Find the yellow sticky note near the tower. Hold the left mouse button to grow it, then press E to take it.',
      clip: 'Find the paper clip in the red cat bowl. Hold the left mouse button to grow it, then press E to take it.',
      suit: 'You have all three pieces. Go to Peter’s blue notebook and press E to build the suit.',
      tune: 'Look at the coil panel on the right. Hold the right mouse button on coils two and three. Then hold the left mouse button on coil one. Each coil locks when it is in tune.',
      escape: 'Run away from the emitter. Keep moving, and stay out of the red rings. Lightning strikes there.',
      notes: 'Go to the blue notebook and press E to read Peter’s notepad.',
      coils: 'Drain the next coil shown on the panel. Aim at it and hold the right mouse button.',
      ground: 'Your gauntlet is burning! Aim at the metal lamp base and hold the left mouse button to empty it.',
    },
  },
  3: {
    tasks: [
      'The computer burned out. The only way to repair it is from the inside. Climb the main wire on the side of the tower and go in.',
      'This is the motherboard. Three of its power lines are broken. Repair all three. In here, anything you grow shrinks back, unless you lock it.',
      'All the power lines are repaired, but something is still draining power. There is a hidden area in the far corner. Find out what Peter is hiding.',
      'Now Liyan knows the truth. It is time to restart the computer. The power switch needs a heavy landing from high above.',
    ],
    steps: {
      enter: 'Go to the wire on the side of the tower. Press E to grab it, then hold W to climb into the glowing port.',
      coin: 'Find the silver coin battery. Aim at it and hold the right mouse button. It gives you two locks.',
      bead: 'Aim at the silver solder bead and hold the left mouse button to grow it. Then press R quickly to lock its size.',
      solder: 'Go to the broken line with the red light and press E to repair it. Press H to see where it is.',
      caps: 'Shrink each blue capacitor to exactly one times its size. Use short clicks of the right mouse button, and stop when it turns green.',
      twist: 'Go to the glowing area in the far corner. Press H to see where it is.',
      restart: 'Grab the hanging cable with E and climb high. Then press Space to let go and land on the power switch.',
    },
  },
  4: {
    tasks: [
      'To restart the emitter safely, Liyan needs Peter’s Safe Chip. It is locked in the desk cupboard. First, find out where Peter keeps the key.',
      'The key is pinned high on the corkboard, too far to climb. Fly there on Peter’s paper plane and knock it down.',
      'Liyan has the key. The cupboard is under the desk, on the left. Carry the key up there and open the lock. Stand still if the drone’s light touches you.',
      'The cupboard is open, but there are five chips, and only one is safe. Use Peter’s note and the weight of each chip to find the right one.',
    ],
    steps: {
      scan: 'Turn to the corkboard on the right wall and press Q to scan it.',
      mass: 'The plane needs four units of mass. Hold the right mouse button on the stapler, then on the tape roll.',
      launch: 'Go to the paper plane on the yellow ruler and press E. Aim with W, A, S and D until the line turns green, then press Space.',
      getkey: 'Aim at the key on the floor and hold the right mouse button to shrink it. Then walk to it and press E.',
      wire: 'Carry the key to the charger wire below the cupboard. Press E to grab the wire, then hold W to climb.',
      keyin: 'Go to the cupboard lock and press E to put the key in.',
      keygrow: 'Aim at the key in the lock and hold the left mouse button until it is full size.',
      keyturn: 'Press E to turn the key.',
      note: 'Go inside the cupboard and press E to read Peter’s note on the wall.',
      clip: 'Aim at the long metal clip above the chips and hold the right mouse button to shrink it.',
      chip: 'Find the chip that weighs four point six six, and whose number reads the same forwards and backwards. Press E to pull it out.',
    },
  },
  5: {
    tasks: [
      'This is the last step. Put the Safe Chip into the emitter and start charging it, before Peter gets back.',
      'Peter is coming back, and he will try to stop the machine. Protect the charge until it reaches one hundred percent, without hurting him.',
      'The emitter is ready and the power is set. Now pull your lost mass back through the beam, and grow to full size again.',
      'Liyan is back to normal size, face to face with Peter. Decide what to do with the evidence.',
    ],
    steps: {
      chip: 'Carry the Safe Chip to the glowing slot on the left side of the emitter and press E.',
      lock: 'Aim at each shaking coil and press R to lock it. There are three coils.',
      kill: 'The charge will freeze at 64 percent. Jump on the keys K, I, L, L, and then Enter. Shrink any key that swells up.',
      charge: 'Wait for the charge to climb. Get ready for Peter.',
      defend: 'When Peter reaches for the plug, shrink the plug, or grow the book next to it. When he reaches for you, run.',
      restore: 'Aim at the white light on top of the emitter and keep holding the right mouse button.',
    },
  },
};
