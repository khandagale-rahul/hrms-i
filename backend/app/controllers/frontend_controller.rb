class FrontendController < ApplicationController
  def index
    expires_now
    send_file Rails.public_path.join("index.html"), type: "text/html", disposition: "inline"
  end
end
