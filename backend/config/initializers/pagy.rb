# Pagination defaults: 25 per page; the client may ask for up to 100 with ?per_page=.
Pagy::OPTIONS[:limit] = 25
Pagy::OPTIONS[:client_limit] = 100
Pagy::OPTIONS[:limit_key] = "per_page"
Pagy::OPTIONS.freeze
