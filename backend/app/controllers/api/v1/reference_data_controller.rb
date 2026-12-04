module Api
  module V1
    class ReferenceDataController < ApplicationController
      def show
        render json: ReferenceDataSerializer.new(
          countries: Country.includes(:currency).order(:name),
          departments: Department.order(:name),
          job_titles: JobTitle.order(:name)
        )
      end
    end
  end
end
