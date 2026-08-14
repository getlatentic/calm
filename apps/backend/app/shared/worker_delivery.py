"""Transport-neutral policy for bounding durable worker redelivery loops."""

# Three claims tolerate a transient crash or deployment during work while still
# preventing one poison message from being redelivered forever.
MAX_TASK_DELIVERIES = 3
