module Api
  module V1
    module Insights
      class PayDistributionsController < ApplicationController
        def show
          # expect takes a scalar only: an array or hash id is a 400, not a 500.
          country = Country.includes(:currency).find(params.expect(:country_id))
          job_title = JobTitle.find(params.expect(:job_title_id)) if params[:job_title_id].present?

          render json: PayDistributionSerializer.new(::Insights::PayDistribution.new(country:, job_title:).call)
        end
      end
    end
  end
end
