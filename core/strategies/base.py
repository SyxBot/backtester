"""Base strategy class for user-defined strategies."""

class BaseStrategy:
    """Base class for all trading strategies."""
    
    def __init__(self, config=None):
        self.name = self.__class__.__name__
        self.config = config or {}
    
    def initialize(self, data):
        """Initialize strategy with historical data."""
        pass
    
    def next(self, data):
        """Process next bar of data and return signals."""
        return {}
    
    def get_parameters(self):
        """Return configurable parameters."""
        return {}