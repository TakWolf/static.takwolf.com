const demoButton = document.querySelector("#demo-button");
const scoreUpTemplate = document.querySelector("#score-up-template");

const SOLVER_STEP = 0.001;

function normalize(value, start, end) {
    return (value - start) / (end - start);
}

function project(value, start, end) {
    return start + value * (end - start);
}

function quadraticOutInterpolation(value, start, end) {
    return start + (2 * value - value * value) * (end - start);
}

function frictionForTension(tension) {
    if (tension <= 18) {
        return 0.0007 * tension ** 3 - 0.031 * tension ** 2 + 0.64 * tension + 1.28;
    }
    if (tension <= 44) {
        return 0.000044 * tension ** 3 - 0.006 * tension ** 2 + 0.36 * tension + 2;
    }
    return 0.00000045 * tension ** 3 - 0.000332 * tension ** 2 + 0.1078 * tension + 5.84;
}

function reboundConfig(bounciness, speed) {
    const normalizedBounciness = project(normalize(bounciness / 1.7, 0, 20), 0, 0.8);
    const bouncyTension = project(normalize(speed / 1.7, 0, 20), 0.5, 200);
    const bouncyFriction = quadraticOutInterpolation(
        normalizedBounciness,
        frictionForTension(bouncyTension),
        0.01
    );

    return {
        tension: (bouncyTension - 30) * 3.62 + 194,
        friction: (bouncyFriction - 8) * 3 + 25
    };
}

class Spring {
    constructor(bounciness, speed) {
        const config = reboundConfig(bounciness, speed);
        this.tension = config.tension;
        this.friction = config.friction;
        this.value = 0;
        this.velocity = 0;
        this.elapsed = 0;
    }

    advance(deltaSeconds) {
        this.elapsed += Math.min(deltaSeconds, 0.064);
        while (this.elapsed >= SOLVER_STEP) {
            this.integrate(SOLVER_STEP);
            this.elapsed -= SOLVER_STEP;
        }
    }

    integrate(step) {
        const acceleration = (value, velocity) =>
            this.tension * (1 - value) - this.friction * velocity;

        const aVelocity = this.velocity;
        const aAcceleration = acceleration(this.value, this.velocity);
        const bValue = this.value + aVelocity * step * 0.5;
        const bVelocity = this.velocity + aAcceleration * step * 0.5;
        const bAcceleration = acceleration(bValue, bVelocity);
        const cValue = this.value + bVelocity * step * 0.5;
        const cVelocity = this.velocity + bAcceleration * step * 0.5;
        const cAcceleration = acceleration(cValue, cVelocity);
        const dValue = this.value + cVelocity * step;
        const dVelocity = this.velocity + cAcceleration * step;
        const dAcceleration = acceleration(dValue, dVelocity);

        this.value += step * (aVelocity + 2 * bVelocity + 2 * cVelocity + dVelocity) / 6;
        this.velocity += step * (aAcceleration + 2 * bAcceleration + 2 * cAcceleration + dAcceleration) / 6;
    }
}

function accelerateDecelerate(value) {
    return Math.cos((value + 1) * Math.PI) / 2 + 0.5;
}

function progressBetween(elapsed, start, duration) {
    return Math.min(1, Math.max(0, (elapsed - start) / duration));
}

function setEarRotation(leftEar, rightEar, springValue) {
    if (springValue < 0.5) {
        const value = springValue * 2;
        leftEar.style.transform = `rotate(${-10 + 100 * value}deg)`;
        rightEar.style.transform = `rotate(${10 - 100 * value}deg)`;
        return;
    }

    const value = (springValue - 0.5) * 2;
    leftEar.style.transform = `rotate(${90 - 90 * value}deg)`;
    rightEar.style.transform = `rotate(${-90 + 90 * value}deg)`;
}

function playScoreUp() {
    const existingOverlay = document.querySelector(".score-overlay");
    if (existingOverlay) {
        return;
    }

    const overlay = scoreUpTemplate.content.firstElementChild.cloneNode(true);
    const circle = overlay.querySelector(".green-circle");
    const qiu = overlay.querySelector(".qiu-motion");
    const eyes = overlay.querySelector(".qiu-eyes");
    const leftEar = overlay.querySelector(".ear-slot-left");
    const rightEar = overlay.querySelector(".ear-slot-right");
    const scoreText = overlay.querySelector(".score-text");
    scoreText.textContent = "Ciallo～(∠・ω< )⌒☆";
    document.body.append(overlay);

    const bodySpring = new Spring(22, 10);
    const eyesSpring = new Spring(20, 5);
    let earSpring = null;
    let bodyPeak = 0;
    let previousTime = performance.now();
    const startTime = previousTime;

    function render(now) {
        const elapsed = now - startTime;
        const deltaSeconds = (now - previousTime) / 1000;
        previousTime = now;

        const circleProgress = accelerateDecelerate(progressBetween(elapsed, 0, 400));
        circle.style.transform = `scale(${circleProgress * 3})`;
        circle.style.opacity = String(1 - circleProgress);
        if (elapsed >= 400) {
            circle.hidden = true;
        }

        if (elapsed >= 300) {
            bodySpring.advance(deltaSeconds);
            qiu.style.transform = `translateY(${-90 * bodySpring.value}px)`;
            leftEar.style.transform ||= "rotate(-10deg)";
            rightEar.style.transform ||= "rotate(10deg)";

            if (!earSpring && bodySpring.value < bodyPeak) {
                earSpring = new Spring(10, 10);
            } else {
                bodyPeak = Math.max(bodyPeak, bodySpring.value);
            }
        }

        if (elapsed >= 450) {
            eyesSpring.advance(deltaSeconds);
            eyes.style.transform = `translateY(${-45 * eyesSpring.value}px)`;
        }

        if (earSpring) {
            earSpring.advance(deltaSeconds);
            setEarRotation(leftEar, rightEar, earSpring.value);
        }

        const textProgress = accelerateDecelerate(progressBetween(elapsed, 300, 300));
        scoreText.style.opacity = String(textProgress);
        scoreText.style.transform = `translateX(-50%) translateY(${150 * (1 - textProgress)}%) scale(${0.8 + 0.2 * textProgress})`;

        if (elapsed < 3000) {
            requestAnimationFrame(render);
        } else {
            overlay.remove();
            demoButton.focus({ preventScroll: true });
        }
    }

    requestAnimationFrame(render);
}

demoButton.addEventListener("click", playScoreUp);
