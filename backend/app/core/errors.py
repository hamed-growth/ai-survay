class SupabaseNotConfigured(RuntimeError):
    pass


class SupabaseRequestError(RuntimeError):
    def __init__(self, status_code: int, message: str = "Supabase request failed") -> None:
        self.status_code = status_code
        super().__init__(message)
