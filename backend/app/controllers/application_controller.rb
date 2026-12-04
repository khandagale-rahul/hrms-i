class ApplicationController < ActionController::API
  include ActionController::Cookies

  # Runs before authentication: a cross-site form cannot send JSON, so this
  # blocks login CSRF and form posts from sibling subdomains.
  before_action :require_json_request, unless: -> { request.get? || request.head? }

  include Authentication

  private
    def require_json_request
      return if request.media_type == Mime[:json].to_s

      render json: { error: "Requests must be JSON" }, status: :unsupported_media_type
    end
end
