// The Emberwing herself, drawn from a chase camera just behind and above
// the tail: tapered fuselage, broad parasol wing, spinning prop disc,
// striped tail feathers and a glass canopy catching the sunset.

function wingShape(ctx, dir, flex) {
  // One wing panel sweeping out from the fuselage, tip raised by flex.
  ctx.beginPath();
  ctx.moveTo(dir * 18, -34);
  ctx.quadraticCurveTo(dir * 150, -52 - flex, dir * 268, -38 - flex * 1.6);
  ctx.quadraticCurveTo(dir * 282, -34 - flex * 1.6, dir * 274, -20 - flex * 1.4);
  ctx.quadraticCurveTo(dir * 150, -6, dir * 22, 2);
  ctx.closePath();
}

function tailPlane(ctx, dir) {
  ctx.beginPath();
  ctx.moveTo(dir * 10, 86);
  ctx.quadraticCurveTo(dir * 74, 78, dir * 108, 88);
  ctx.quadraticCurveTo(dir * 112, 98, dir * 100, 102);
  ctx.quadraticCurveTo(dir * 52, 104, dir * 12, 100);
  ctx.closePath();
}

export function drawAircraft(ctx, cx, cy, scale, roll, pitch, propAngle, throttle, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll);
  ctx.scale(scale, scale * (1 - Math.abs(pitch) * 0.10));
  ctx.translate(0, pitch * 26);

  const flex = Math.sin(time * 7) * 2.2 + throttle * 3;

  // Soft drop shadow of the airframe on the haze below.
  ctx.fillStyle = 'rgba(30,16,48,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, 132, 210, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tailplane first (nearest the camera, drawn under the fuselage).
  for (const dir of [-1, 1]) {
    tailPlane(ctx, dir);
    const tg = ctx.createLinearGradient(dir * 10, 0, dir * 110, 0);
    tg.addColorStop(0, '#e85d3d');
    tg.addColorStop(1, '#f58a4c');
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,30,20,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Main wings with ember-to-amber gradient and teal tips.
  for (const dir of [-1, 1]) {
    wingShape(ctx, dir, flex);
    const wg = ctx.createLinearGradient(0, -56, 0, 4);
    wg.addColorStop(0, '#ffb26b');
    wg.addColorStop(0.55, '#f4733d');
    wg.addColorStop(1, '#d94f30');
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,30,20,0.5)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Rib lines across the wing.
    ctx.strokeStyle = 'rgba(120,40,20,0.35)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      const rx = dir * (52 + i * 50);
      ctx.beginPath();
      ctx.moveTo(rx, -44 - flex * (i / 4) + i * 2);
      ctx.lineTo(rx - dir * 6, -8 - flex * (i / 4));
      ctx.stroke();
    }
    // Teal tip cap with a cream roundel.
    ctx.beginPath();
    ctx.ellipse(dir * 252, -30 - flex * 1.5, 26, 11, dir * -0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#177e89';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dir * 252, -30 - flex * 1.5, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3d6';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dir * 252, -30 - flex * 1.5, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#e85d3d';
    ctx.fill();
    // Wing struts down to the fuselage.
    ctx.strokeStyle = '#5c3a2e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(dir * 128, -16);
    ctx.lineTo(dir * 26, 44);
    ctx.stroke();
  }

  // Fuselage: cream body tapering from tail (near) to nose (far).
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#d9c9a8');
  body.addColorStop(0.35, '#fff3d6');
  body.addColorStop(0.62, '#ffe9c0');
  body.addColorStop(1, '#c9b18c');
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(30, -96, 34, -40);
  ctx.quadraticCurveTo(36, 30, 24, 92);
  ctx.quadraticCurveTo(16, 118, 0, 120);
  ctx.quadraticCurveTo(-16, 118, -24, 92);
  ctx.quadraticCurveTo(-36, 30, -34, -40);
  ctx.quadraticCurveTo(-30, -96, 0, -118);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Ember cheatline stripes along the body.
  ctx.strokeStyle = '#e85d3d';
  ctx.lineWidth = 7;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 27, -52);
    ctx.quadraticCurveTo(dir * 31, 20, dir * 19, 96);
    ctx.stroke();
  }

  // Vertical fin with a sunburst flash.
  ctx.beginPath();
  ctx.moveTo(0, 58);
  ctx.quadraticCurveTo(4, 96, 3, 124);
  ctx.lineTo(-3, 124);
  ctx.quadraticCurveTo(-4, 96, 0, 58);
  ctx.closePath();
  ctx.fillStyle = '#177e89';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 104, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#ffb26b';
  ctx.fill();

  // Glass canopy with a sunset glint.
  const canopy = ctx.createLinearGradient(-20, -84, 20, -30);
  canopy.addColorStop(0, '#bfe8f2');
  canopy.addColorStop(0.5, '#3d7ea6');
  canopy.addColorStop(1, '#274b73');
  ctx.beginPath();
  ctx.ellipse(0, -56, 21, 34, 0, 0, Math.PI * 2);
  ctx.fillStyle = canopy;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,50,80,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-7, -70, 6, 15, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
  // Pilot's helmet dot inside the glass.
  ctx.beginPath();
  ctx.arc(0, -44, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#f4c95d';
  ctx.fill();

  // Engine cowling and the blurred propeller disc at the nose.
  ctx.beginPath();
  ctx.ellipse(0, -112, 24, 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#b8432c';
  ctx.fill();
  ctx.save();
  ctx.translate(0, -122);
  ctx.scale(1, 0.30);
  const disc = ctx.createRadialGradient(0, 0, 8, 0, 0, 96);
  disc.addColorStop(0, 'rgba(60,40,30,0.10)');
  disc.addColorStop(0.8, 'rgba(60,40,30,0.28)');
  disc.addColorStop(1, 'rgba(60,40,30,0.05)');
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.rotate(propAngle);
  ctx.fillStyle = 'rgba(74,48,32,0.85)';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dir * 52, 0, 48, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, -122, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#f4c95d';
  ctx.fill();
  ctx.strokeStyle = '#8a5a20';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Fixed landing gear with spatted wheels.
  for (const dir of [-1, 1]) {
    ctx.strokeStyle = '#5c3a2e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(dir * 20, 34);
    ctx.lineTo(dir * 46, 84);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(dir * 48, 94, 13, 19, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#2e2a33';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(dir * 48, 94, 6, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e85d3d';
    ctx.fill();
  }

  ctx.restore();
}
