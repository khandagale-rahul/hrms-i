class ApplicationController < ActionController::API
  include ActionController::Cookies

  InvalidPage = Class.new(StandardError)

  # Runs before authentication: a cross-site form cannot send JSON, so this
  # blocks login CSRF and form posts from sibling subdomains.
  before_action :require_json_request, unless: -> { request.get? || request.head? }

  include Authentication
  include Pagy::Method

  rescue_from InvalidPage do
    render json: { error: "Page must be a positive whole number" }, status: :bad_request
  end

  rescue_from ActionController::ParameterMissing do |error|
    render json: { error: "Request is missing #{error.param}" }, status: :bad_request
  end

  rescue_from ActiveRecord::RecordNotFound do |error|
    render json: { error: "#{error.model&.underscore&.humanize || "Record"} not found" }, status: :not_found
  end

  private
    def require_json_request
      return if request.media_type == Mime[:json].to_s

      render json: { error: "Requests must be JSON" }, status: :unsupported_media_type
    end

    # Returns [records, meta] for the requested page. Pagy itself would treat a bad page as page 1.
    def paginate(collection)
      raise InvalidPage if params.key?(:page) && !params[:page].to_s.match?(/\A[1-9]\d*\z/)

      pagy, records = pagy(:offset, collection)
      [ records, { page: pagy.page, per_page: pagy.limit, total_count: pagy.count, total_pages: pagy.last } ]
    end
end
