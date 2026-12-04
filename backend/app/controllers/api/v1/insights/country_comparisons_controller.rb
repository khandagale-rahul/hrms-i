module Api
  module V1
    module Insights
      class CountryComparisonsController < ApplicationController
        def show
          # expect takes a scalar only: an array or hash id is a 400, not a 500.
          job_title = JobTitle.find(params.expect(:job_title_id)) if params[:job_title_id].present?

          render json: CountryComparisonSerializer.new(::Insights::CountryComparison.new(job_title:).call)
        end
      end
    end
  end
end
