// --- Type Definitions ---

interface Point {
    x: number;
    y: number;
    trend: number;
}


// --- Utility Functions ---

/**
 * Generates a random number within a specified range.
 * @param lo The lower bound of the range.
 * @param hi The upper bound of the range.
 * @returns A random number between lo and hi.
 */
function randrange(lo: number, hi: number): number {
    return Math.random() * (hi - lo) + lo;
}


// --- Falling Bills Animation ---

const BILL_IMAGE_URL: string = 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Usdollar100front.jpg/2560px-Usdollar100front.jpg';
const billsContainer: HTMLElement | null = document.getElementById('bills');

/**
 * Creates a single falling bill element and adds it to the DOM.
 * The bill is automatically removed after its animation completes.
 */
function createBill(): void {
    if (!billsContainer) return;

    const bill = document.createElement('img');
    bill.src = BILL_IMAGE_URL;
    bill.className = 'bill';
    bill.onerror = () => {
        bill.style.display = 'none'; // Hide if the image fails to load
    };

    const horizontalPosition: number = Math.random() * 100;
    const fallDuration: number = Math.random() * 5 + 3;
    const startDelay: number = Math.random() * 4;

    const initX = randrange(0, 360);
    const initY = randrange(0, 360);
    const initZ = randrange(0, 360);
    const maxOffset = 360 * 10;
    const offsetX = randrange(-maxOffset, maxOffset);
    const offsetY = randrange(-maxOffset, maxOffset);
    const offsetZ = randrange(-maxOffset, maxOffset);
    const overshoot_abs = 500;
    const overshoot_rel = 1.2;
    const initialTransform = `rotateX(${initX}deg) rotateY(${initY}deg) rotateZ(${initZ}deg)`;
    const targetTransform = `translateY(calc(${overshoot_abs}px + ${overshoot_rel * 100}vh)) ` +
        `rotateX(${initX + offsetX}deg) rotateY(${initY + offsetY}deg) rotateZ(${initZ + offsetZ}deg)`;

    bill.style.left = `${horizontalPosition}vw`;
    bill.style.animationDuration = `${fallDuration}s`;
    bill.style.animationDelay = `${startDelay}s`;

    billsContainer.appendChild(bill);

    const totalFallDistance = window.innerHeight * overshoot_rel + overshoot_abs;

    const calculatedDurationMs = (totalFallDistance / 200) * 1000 * randrange(0.8, 1.5);

    const fallAnimation = bill.animate(
        [
            // Keyframe 0 (From state)
            { transform: initialTransform, opacity: 0.9 },
            // Keyframe 1 (To state)
            { transform: targetTransform, opacity: 0.5 }
        ],
        {
            duration: calculatedDurationMs,
            easing: 'linear', // Similar to animation-timing-function
            fill: 'forwards', // Similar to animation-fill-mode
        }
    );

    fallAnimation.onfinish = () => {
        bill.remove();
    };
}

// Start the bill creation interval
setInterval(createBill, 150);


// --- Stock Graph Background ---

const canvas = document.getElementById('stockGraph') as HTMLCanvasElement;
const ctx: CanvasRenderingContext2D = canvas.getContext('2d')!;

// --- Configuration ---
const margin: number = 100; // Margin from top/bottom of the canvas
const yAxisMargin: number = 120; // Space reserved for Y-axis labels
const gridSpacing: number = 50; // Pixels between each grid line
const yAxisBaseValue: number = 1000; // The starting "price" at the center of the screen

// --- State Variables ---
let points: Point[] = []; // Array to store all points of the line
let trend_left_time: number = 0; // Time left for the current up/down trend
let yValueOffset: number = 0; // Tracks vertical scrolling for the Y-axis labels

// --- Trend and Movement Parameters ---
const dy_range: [number, number] = [5, 40]; // Range of vertical change per step
const down_up_prob: [number, number] = [7, 10];
const streak_time_range = [1, 4];
const expected_up: number =
    (dy_range[0] + dy_range[1]) / 2 *
    (streak_time_range[0] + streak_time_range[1]) / 2 *
    (down_up_prob[1] - down_up_prob[0]);
// const dx: number = 16 / 8 * expected_up; // Horizontal change per step
const dx = 20;

/**
 * Resizes the canvas to fit the window and initializes the graph's starting point.
 */
function resizeCanvas(): void {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    // Initialize the starting point if it doesn't exist
    if (points.length === 0) {
        points.push({
            x: yAxisMargin,
            y: canvas.height / 2,
            trend: 1
        });
    }
}

// Add resize listener
window.addEventListener('resize', resizeCanvas);

/**
 * Draws a static grid on the canvas background.
 */
function drawGrid(): void {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;

    // Draw vertical grid lines
    for (let x = yAxisMargin; x < canvas.width; x += gridSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    // Draw horizontal grid lines
    for (let y = 0; y < canvas.height; y += gridSpacing) {
        ctx.beginPath();
        ctx.moveTo(yAxisMargin, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

/**
 * Draws the Y-axis labels on the left side of the canvas.
 * The labels update based on the vertical scroll offset (yValueOffset).
 */
function drawYAxis(): void {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '20px Inter';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let y = 0; y < canvas.height; y += gridSpacing) {
        if (y === 0) continue; // Skip drawing at the very top edge
        // Calculate the "price" value for this grid line
        const value: number = 1000 * Math.round(yAxisBaseValue - ((y - canvas.height / 2) - yValueOffset));
        ctx.fillText(`$${value}`, yAxisMargin - 10, y);
    }
}

/**
 * Draws the stock line graph based on the points stored in the `points` array.
 */
function drawLine(): void {
    if (points.length < 2) return;

    ctx.lineWidth = 4;

    for (let i = 1; i < points.length; i++) {
        const p1: Point = points[i - 1];
        const p2: Point = points[i];

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);

        // Set line color based on the trend (up or down)
        ctx.strokeStyle = p2.trend < 0 ? "#f00" : "#0f0"; // Red for down, Green for up
        ctx.stroke();
    }
}

/**
 * The main animation loop to update and render the graph every frame.
 */
function updateGraph(): void {
    // --- 1. Update Logic: Calculate the next point ---

    // Update trend direction and duration
    trend_left_time -= Math.sign(trend_left_time);
    if (trend_left_time == 0) {
        trend_left_time = randrange(0, down_up_prob[0] + down_up_prob[1]) < down_up_prob[0] ? -1 : 1;
        trend_left_time *= Math.round(randrange(streak_time_range[0], streak_time_range[1]));
    }
    const trendSign: number = Math.sign(trend_left_time);

    // Get the last point to extend the line from
    const lastPoint: Point = points[points.length - 1];

    // Calculate the new point's position
    let newX: number = lastPoint.x + dx;
    let newY: number = lastPoint.y - trendSign * randrange(dy_range[0], dy_range[1]);

    // --- 2. Handle Scrolling ---

    let shiftX: number = 0;
    // Scroll horizontally if the line reaches the right edge
    if (newX > canvas.width - margin) {
        shiftX = newX - (canvas.width - margin);
    }

    let shiftY: number = 0;
    // Scroll vertically if the line reaches the top or bottom margins
    if (newY < margin) {
        shiftY = margin - newY;
    } else if (newY > canvas.height - margin) {
        shiftY = (canvas.height - margin) - newY;
    }

    // Apply shifts to all existing points if scrolling is needed
    if (shiftX !== 0 || shiftY !== 0) {
        yValueOffset += shiftY; // Update the Y-axis value offset
        for (const p of points) {
            p.x -= shiftX;
            p.y += shiftY;
        }
        // Also adjust the new point's position by the calculated shift
        newX -= shiftX;
        newY += shiftY;
    }

    // Add the new point to the array
    points.push({ x: newX, y: newY, trend: trendSign });

    // Remove points that are now off-screen to the left to save memory
    points = points.filter(p => p.x > -ctx.lineWidth); // Keep points just off-screen for smooth lines


    // --- 3. Render Frame ---

    // Clear the entire canvas for redrawing
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw the background elements first
    drawGrid();
    drawYAxis();

    // Draw the main stock line on top
    drawLine();
}

// Initialize the canvas and start the animation loop
resizeCanvas();
setInterval(updateGraph, 500);
