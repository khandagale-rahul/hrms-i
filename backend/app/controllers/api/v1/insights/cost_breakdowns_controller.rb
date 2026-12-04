module Api
  module V1
    module Insights
      class CostBreakdownsController < ApplicationController
        def show
          render json: CostBreakdownSerializer.new(::Insights::CostBreakdown.new.call)
        end
      end
    end
  end
end
