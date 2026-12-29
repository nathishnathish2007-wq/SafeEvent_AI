"""
SafeEvent AI - Stage 1 training data generator.

Produces 1,000 synthetic historical event records describing social-media hype
around an event and the attendance that actually turned up.

IMPORTANT - THIS IS SYNTHETIC DATA.
No Instagram, X/Twitter or Facebook API is contacted, and none of these numbers
came from a real platform. They are generated locally from the model below. The
architecture is arranged so that the four hype features can later be swapped for
real API figures without retraining anything else, but that is NOT done here and
this project does not claim to be connected to any social network.

Generative model
----------------
Each row starts from a venue capacity drawn from a realistic mix of small,
medium and large venues. Social-media activity is then generated *from* that
capacity (a stadium show generates more chatter than a 300-seat seminar) times a
per-event "hype multiplier" that is itself random - this is what stops every
event from sitting on the same line, and is why the model has something to learn
rather than a formula to memorise.

Attendance is then built as a turnout fraction of capacity:

    base_turnout  = 0.55                       floor for a poorly promoted event
    + hype_lift   from X mentions, Instagram posts, Facebook RSVPs, each
                  measured *per seat* so a 500-person venue and a 50,000-person
                  venue are judged on comparable scales
    + sentiment_lift from sentiment_score
    x noise       lognormal, weather / traffic / competing events / everything
                  we do not observe

    attendance_actual = round(capacity * clip(turnout, 0.05, 1.02))

Facebook RSVPs are weighted most heavily because an RSVP is an intent signal,
while a mention or a post is only an awareness signal. The 1.02 ceiling allows
the rare mild overshoot (gate-crashing, standing room) that real event data
contains, so the model is not taught that capacity is a hard wall.

Output: social_hype_dataset.csv with exactly the six columns the model uses.

Run:  python generate_dataset.py
"""

import os

import numpy as np
import pandas as pd

RANDOM_SEED = 42
N_ROWS = 1000

OUT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                        "social_hype_dataset.csv")


def generate(n_rows: int = N_ROWS, seed: int = RANDOM_SEED) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    # ---------------------------------------------------------------- venues
    # Three venue classes so the dataset is not one uniform blob of capacities.
    # Roughly: 45% small halls, 40% mid-size grounds, 15% large stadiums.
    venue_class = rng.choice([0, 1, 2], size=n_rows, p=[0.45, 0.40, 0.15])
    capacity = np.where(
        venue_class == 0, rng.integers(200, 2_000, n_rows),
        np.where(venue_class == 1, rng.integers(2_000, 15_000, n_rows),
                 rng.integers(15_000, 80_000, n_rows)),
    ).astype(float)

    # ------------------------------------------------------------ hype level
    # Per-event promotional intensity. Lognormal so most events are ordinary
    # and a few go genuinely viral, which is how real event promotion behaves.
    hype = rng.lognormal(mean=0.0, sigma=0.55, size=n_rows)

    # Platform reach per seat, each with its own dispersion so the three
    # channels are correlated but never redundant.
    x_rate = rng.normal(1.45, 0.55, n_rows).clip(0.15, None)     # mentions/seat
    ig_rate = rng.normal(0.40, 0.18, n_rows).clip(0.03, None)    # posts/seat
    fb_rate = rng.normal(0.34, 0.13, n_rows).clip(0.03, None)    # rsvps/seat

    x_mentions = (capacity * x_rate * hype).round()
    insta_posts = (capacity * ig_rate * hype).round()
    fb_rsvps = (capacity * fb_rate * hype).round()

    # Facebook RSVPs are a headcount commitment, so cap them just above
    # capacity - a venue does not collect 3x its seats in genuine RSVPs.
    fb_rsvps = np.minimum(fb_rsvps, capacity * 1.15).round()

    # Public sentiment on a documented -1.0 (hostile) .. +1.0 (enthusiastic)
    # scale. Centred slightly positive: events people bother to discuss online
    # skew favourable, but controversy exists.
    sentiment_score = rng.normal(0.28, 0.34, n_rows).clip(-1.0, 1.0)

    # ------------------------------------------------------------ attendance
    # Per-seat intensities: this is what makes the relationship scale-free, so
    # a 500-seat hall and a 50,000-seat stadium are judged on the same terms.
    x_per_seat = x_mentions / capacity
    ig_per_seat = insta_posts / capacity
    fb_per_seat = fb_rsvps / capacity

    # Diminishing returns on awareness signals - the 20,000th mention moves
    # turnout far less than the 200th. RSVPs enter linearly: they are intent.
    hype_lift = (
        0.115 * np.tanh(x_per_seat / 1.6)
        + 0.085 * np.tanh(ig_per_seat / 0.45)
        + 0.230 * np.clip(fb_per_seat, 0.0, 1.0)
    )

    sentiment_lift = 0.105 * sentiment_score

    # Large venues struggle proportionally harder to fill. Small penalty, but
    # it stops the model from thinking capacity is irrelevant once hype is known.
    scale_drag = -0.035 * np.log10(capacity / 1_000.0).clip(0, None)

    noise = rng.lognormal(mean=0.0, sigma=0.085, size=n_rows)

    turnout = (0.55 + hype_lift + sentiment_lift + scale_drag) * noise
    turnout = np.clip(turnout, 0.05, 1.02)

    attendance_actual = np.round(capacity * turnout)

    frame = pd.DataFrame({
        "capacity": capacity.astype(int),
        "x_mentions": x_mentions.astype(int),
        "insta_posts": insta_posts.astype(int),
        "fb_rsvps": fb_rsvps.astype(int),
        "sentiment_score": sentiment_score.round(4),
        "attendance_actual": attendance_actual.astype(int),
    })

    # A handful of events are total washouts - cancelled headliner, storm, a
    # clashing fixture. Without these the model never sees that high hype can
    # still miss, and it becomes overconfident.
    washout_idx = rng.choice(n_rows, size=int(n_rows * 0.02), replace=False)
    frame.loc[washout_idx, "attendance_actual"] = (
        frame.loc[washout_idx, "attendance_actual"] * rng.uniform(0.25, 0.55, len(washout_idx))
    ).round().astype(int)

    return frame


def main() -> None:
    frame = generate()
    frame.to_csv(OUT_PATH, index=False)

    print(f"Wrote {len(frame)} rows -> {OUT_PATH}")
    print(f"Random seed: {RANDOM_SEED} (dataset is reproducible)\n")
    print(frame.describe().round(3).to_string())
    print("\nTurnout (attendance_actual / capacity):")
    turnout = frame["attendance_actual"] / frame["capacity"]
    print(f"  min {turnout.min():.3f}   mean {turnout.mean():.3f}   max {turnout.max():.3f}")
    print("\nFeature correlation with attendance_actual:")
    print(frame.corr(numeric_only=True)["attendance_actual"].round(3).to_string())


if __name__ == "__main__":
    main()
