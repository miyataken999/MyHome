<?php
			$optionsArray = array(
	'fields' => array(
		'gridFields' => array( 
			'job_id',
			'app_id',
			'source_site',
			'title',
			'job_url',
			'budget_jpy',
			'applicants_count',
			'tech_tags',
			'eq_risk_level',
			'colab_win_score',
			'bpms_status',
			'memo',
			'created_at' 
		),
		'searchRequiredFields' => array( 
			 
		),
		'searchPanelFields' => array( 
			 
		),
		'fieldItems' => array(
			'job_id' => array( 
				'import_field' 
			),
			'app_id' => array( 
				'import_field1' 
			),
			'source_site' => array( 
				'import_field2' 
			),
			'title' => array( 
				'import_field3' 
			),
			'job_url' => array( 
				'import_field4' 
			),
			'budget_jpy' => array( 
				'import_field5' 
			),
			'applicants_count' => array( 
				'import_field6' 
			),
			'tech_tags' => array( 
				'import_field7' 
			),
			'eq_risk_level' => array( 
				'import_field8' 
			),
			'colab_win_score' => array( 
				'import_field9' 
			),
			'bpms_status' => array( 
				'import_field10' 
			),
			'memo' => array( 
				'import_field11' 
			),
			'created_at' => array( 
				'import_field12' 
			) 
		) 
	),
	'pageLinks' => array(
		'edit' => false,
		'add' => false,
		'view' => false,
		'print' => false 
	),
	'layoutHelper' => array(
		'formItems' => array(
			'formItems' => array(
				'supertop' => array( 
					 
				),
				'top' => array( 
					'import_header' 
				),
				'grid' => array( 
					'import_field',
					'import_field1',
					'import_field2',
					'import_field3',
					'import_field4',
					'import_field5',
					'import_field6',
					'import_field7',
					'import_field8',
					'import_field9',
					'import_field10',
					'import_field11',
					'import_field12' 
				) 
			),
			'formXtTags' => array(
				'supertop' => array( 
					 
				) 
			),
			'itemForms' => array(
				'import_header' => 'top',
				'import_field' => 'grid',
				'import_field1' => 'grid',
				'import_field2' => 'grid',
				'import_field3' => 'grid',
				'import_field4' => 'grid',
				'import_field5' => 'grid',
				'import_field6' => 'grid',
				'import_field7' => 'grid',
				'import_field8' => 'grid',
				'import_field9' => 'grid',
				'import_field10' => 'grid',
				'import_field11' => 'grid',
				'import_field12' => 'grid' 
			),
			'itemLocations' => array(
				 
			),
			'itemVisiblity' => array(
				 
			) 
		),
		'itemsByType' => array(
			'import_header' => array( 
				'import_header' 
			),
			'import_field' => array( 
				'import_field',
				'import_field1',
				'import_field2',
				'import_field3',
				'import_field4',
				'import_field5',
				'import_field6',
				'import_field7',
				'import_field8',
				'import_field9',
				'import_field10',
				'import_field11',
				'import_field12' 
			) 
		),
		'cellMaps' => array(
			 
		) 
	),
	'page' => array(
		'verticalBar' => false,
		'labeledButtons' => array(
			'update_records' => array(
				 
			),
			'print_pages' => array(
				 
			),
			'register_activate_message' => array(
				 
			),
			'details_found' => array(
				 
			) 
		),
		'hasCustomButtons' => false,
		'customButtons' => array( 
			 
		),
		'codeSnippets' => array( 
			 
		),
		'clickHandlerSnippets' => array( 
			 
		),
		'hasNotifications' => false,
		'menus' => array( 
			 
		),
		'calcTotalsFor' => 1,
		'hasCharts' => false 
	),
	'events' => array(
		'maps' => array( 
			 
		),
		'mapsData' => array(
			 
		),
		'buttons' => array( 
			 
		) 
	) 
);
			$pageArray = array(
	'id' => 'import',
	'type' => 'import',
	'layoutId' => 'first',
	'disabled' => false,
	'default' => 0,
	'forms' => array(
		'supertop' => array(
			'modelId' => 'panel-top',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'top' => array(
			'modelId' => 'import-header',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'import_header' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'grid' => array(
			'modelId' => 'import-grid',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'import_field',
						'import_field1',
						'import_field2',
						'import_field3',
						'import_field4',
						'import_field5',
						'import_field6',
						'import_field7',
						'import_field8',
						'import_field9',
						'import_field10',
						'import_field11',
						'import_field12' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		) 
	),
	'items' => array(
		'import_header' => array(
			'type' => 'import_header' 
		),
		'import_field' => array(
			'field' => 'job_id',
			'type' => 'import_field' 
		),
		'import_field1' => array(
			'field' => 'app_id',
			'type' => 'import_field' 
		),
		'import_field2' => array(
			'field' => 'source_site',
			'type' => 'import_field' 
		),
		'import_field3' => array(
			'field' => 'title',
			'type' => 'import_field' 
		),
		'import_field4' => array(
			'field' => 'job_url',
			'type' => 'import_field' 
		),
		'import_field5' => array(
			'field' => 'budget_jpy',
			'type' => 'import_field' 
		),
		'import_field6' => array(
			'field' => 'applicants_count',
			'type' => 'import_field' 
		),
		'import_field7' => array(
			'field' => 'tech_tags',
			'type' => 'import_field' 
		),
		'import_field8' => array(
			'field' => 'eq_risk_level',
			'type' => 'import_field' 
		),
		'import_field9' => array(
			'field' => 'colab_win_score',
			'type' => 'import_field' 
		),
		'import_field10' => array(
			'field' => 'bpms_status',
			'type' => 'import_field' 
		),
		'import_field11' => array(
			'field' => 'memo',
			'type' => 'import_field' 
		),
		'import_field12' => array(
			'field' => 'created_at',
			'type' => 'import_field' 
		) 
	),
	'version' => 13,
	'imageItem' => array(
		'type' => 'page_image' 
	),
	'imageBgColor' => '#f2f2f2',
	'controlsBgColor' => 'white',
	'imagePosition' => 'right',
	'listTotals' => 1,
	'title' => array(
		 
	) 
);
		?>