export interface PhysicsCharacterBody {
  velocityX: number;
  velocityZ: number;
  positionX: number;
  positionZ: number;
  radius: number;
}

export interface PhysicsInput {
  x: number;
  z: number;
}

/**
 * HamoosaPhysics — Core movement inertia, friction, gravity, and circle-collision helper
 * for King Hamousa and troops.
 */
export class HamoosaPhysics {
  gravity = -9.81;
  friction = 0.85;
  deltaTime = 1 / 60;

  calculateMovement<T extends PhysicsCharacterBody>(
    character: T,
    input: PhysicsInput
  ): T {
    const acceleration = 12;

    character.velocityX += input.x * acceleration * this.deltaTime;
    character.velocityZ += input.z * acceleration * this.deltaTime;

    character.velocityX *= this.friction;
    character.velocityZ *= this.friction;

    character.positionX += character.velocityX * this.deltaTime;
    character.positionZ += character.velocityZ * this.deltaTime;

    return character;
  }

  checkCollision(a: PhysicsCharacterBody, b: PhysicsCharacterBody): boolean {
    const dx = a.positionX - b.positionX;
    const dz = a.positionZ - b.positionZ;
    const distance = Math.sqrt(dx * dx + dz * dz);
    return distance < a.radius + b.radius;
  }
}
