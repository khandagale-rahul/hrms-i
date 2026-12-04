# Serves the React app's index.html for non-API HTML requests. It inherits from
# ActionController::API, not ApplicationController, so the API's login and JSON
# behaviour don't apply to it.
class FrontendController < ActionController::API
  def index
    expires_now
    send_file Rails.public_path.join("index.html"), type: "text/html", disposition: "inline"
  end
end
